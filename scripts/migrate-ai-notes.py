#!/usr/bin/env python3
"""Migrate the Obsidian AI notes into numbered Astro content.

The input tree is read-only.  Running this script repeatedly rebuilds
``src/content/ai`` and ``public/ai/images`` from scratch, so the result is
deterministic and safe to re-run.

The output keeps the original directory hierarchy but has no placeholder
subsection layer:

* an article inside a subsection directory is numbered four levels
  (``chapter.section.subsection.article``) and written to
  ``src/content/ai/<chapter>/<section>/<subsection>/<article> ...md``;
* an article directly inside a section directory is numbered three levels
  (``chapter.section.article``) and written to
  ``src/content/ai/<chapter>/<section>/<article> ...md``.  Its article number
  starts after the subsection count ``K`` (``K + 1``), so it never collides
  with a subsection index.

Chapter-root notes form section ``00`` (章导览).  A README directly inside a
section or subsection directory is its first article.

Usage (from anywhere)::

    python3 scripts/migrate-ai-notes.py

Optional paths can be overridden on the command line; the defaults are
relative to the repository root.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import posixpath
import re
import shutil
import sys
import unicodedata
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Iterable
from urllib.parse import quote, unquote

try:  # PyYAML is only used for the post-run verification.
    import yaml
except ImportError:  # pragma: no cover - fallback keeps the script usable.
    yaml = None  # type: ignore[assignment]

# Astro's ``base`` is ``/``; all generated URLs are root-absolute.
BASE_URL = ""
ATTACHMENT_DIR_DEFAULT = "~/Documents/Obsidian/iopanda/01.Attachments"
OBSIDIAN_PREFIX = "03.Engineering/3.10 AI/"

# (source directory, chapter number, chapter slug, chapter title)
CHAPTER_DEFS = [
    ("3.10.1 Models", 1, "models", "Models"),
    ("3.10.2 Agents", 2, "agents", "Agents"),
    ("3.10.3 Frameworks", 3, "frameworks", "Frameworks"),
    ("3.10.4 Tooling", 4, "tooling", "Tooling"),
    ("3.10.5 Trending Projects", 5, "trending-projects", "Trending Projects"),
]

NUM_PREFIX_RE = re.compile(r"^(\d+(?:\.\d+)*)\s+")
H1_RE = re.compile(r"^#\s+")
WIKI_RE = re.compile(r"(!?)\[\[([^\]]+)\]\]")
FRONTMATTER_RE = re.compile(r"^---\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n)?", re.S)
MARKDOWN_LINK_RE = re.compile(r"!?\[[^\]]*\]\((/ai/[^)\s]+)\)")
# Old knowledge-base numbering in prose: 3.10.C, 3.10.C.S or 3.10.C.S.T.
# The trailing title is deliberately left untouched.
PROSE_NUMBER_RE = re.compile(r"3\.10\.(\d+)(?:\.(\d+))?(?:\.(\d+))?")
NUMBER_RE = re.compile(r"^\d{2}\.\d{2}\.\d{2}(?:\.\d{2})?$")
# A standalone image block: an Obsidian embed (![[...]]) or a Markdown
# image (![alt](...)).  Used only to drop hero images at the top of a note.
LEADING_IMAGE_LINE_RE = re.compile(
    r"^[ \t]*!(?:\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\))[ \t]*$"
)


def nfc(value: str) -> str:
    return unicodedata.normalize("NFC", value)


def split_prefix(name: str) -> tuple[tuple[int, ...], str]:
    """Split ``01 Foo`` / ``1.10 Foo`` into its numeric tuple and title."""
    match = NUM_PREFIX_RE.match(name)
    if not match:
        return (), name.strip()
    return tuple(int(part) for part in match.group(1).split(".")), name[match.end() :].strip()


def prefix_key(prefix: tuple[int, ...]) -> tuple[int, tuple[int, ...]]:
    # Directories / files without a numeric prefix sort after numbered ones.
    return (0, prefix) if prefix else (1, ())


def natural_dir_key(name: str) -> tuple[int, tuple[int, ...], str]:
    """Sort key for a directory or file (names such as 2026-09 are natural)."""
    match = re.match(r"^(\d+(?:[.\-]\d+)*)", name)
    if not match:
        return 1, (), name
    parts = re.split(r"[.\-]", match.group(1))
    return 0, tuple(int(part) for part in parts), name


def load_title_zh(path: Path) -> dict[str, str]:
    """Load the English -> Chinese title map, ignoring ``_``-prefixed keys."""
    if not path.is_file():
        raise SystemExit(f"missing title mapping: {path}")
    raw = json.loads(path.read_text(encoding="utf-8"))
    return {
        key: value
        for key, value in raw.items()
        if not key.startswith("_") and isinstance(value, str)
    }


def strip_md(value: str) -> str:
    return value[:-3] if value.lower().endswith(".md") else value


def read_text(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    if text.startswith("﻿"):
        text = text[1:]
    return text.replace("\r\n", "\n").replace("\r", "\n")


def split_frontmatter(text: str) -> tuple[str | None, str]:
    match = FRONTMATTER_RE.match(text)
    if not match:
        return None, text
    return match.group(1), text[match.end() :]


def strip_leading_image_blocks(body: str) -> tuple[str, int]:
    """Drop hero images at the very start of an article body.

    Only image blocks before the first real content are removed; inline
    images further down the article are kept.  Consecutive leading images
    are removed as well so no empty image block is left behind.
    """
    removed = 0
    while True:
        lines = body.split("\n")
        index = 0
        while index < len(lines) and not lines[index].strip():
            index += 1
        if index >= len(lines) or not LEADING_IMAGE_LINE_RE.match(lines[index]):
            break
        body = "\n".join(lines[index + 1 :]).lstrip("\n")
        removed += 1
    return body, removed


def parse_frontmatter(frontmatter: str | None) -> dict[str, str]:
    values: dict[str, str] = {}
    if not frontmatter:
        return values
    for line in frontmatter.splitlines():
        if not line.strip() or line.lstrip().startswith("#") or ":" not in line:
            continue
        key, value = line.split(":", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        values[key.strip()] = value
    return values


def tree_digest(root: Path) -> str:
    """Hash every file below ``root`` so the read-only input can be checked."""
    digest = hashlib.sha256()
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        digest.update(path.relative_to(root).as_posix().encode("utf-8"))
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()


@dataclass
class Article:
    source_rel: str  # POSIX path relative to the input root, including .md
    chapter: int
    chapter_slug: str
    chapter_title: str
    section: int
    section_title: str
    # ``None`` means the article is attached directly to its section.
    subsection: int | None
    subsection_title: str | None
    group: str
    title: str
    file_key: tuple[int, ...]
    order_key: tuple[int, ...]
    is_readme: bool
    number: str = ""
    out_rel: str = ""
    url: str = ""

    @property
    def source_id(self) -> str:
        """Path relative to the chapter directory, without the .md suffix."""
        rel = self.source_rel.split("/", 1)[1] if "/" in self.source_rel else self.source_rel
        return strip_md(rel)


@dataclass
class SubsectionPlan:
    chapter: int
    chapter_slug: str
    chapter_title: str
    section: int
    section_title: str
    subsection: int
    title: str
    directory: str  # POSIX path relative to the input root
    source_name: str  # original subsection directory name ("" for 00)
    articles: list[Article] = field(default_factory=list)

    @property
    def url(self) -> str:
        return (
            f"{BASE_URL}/ai/{self.chapter:02d}-{self.chapter_slug}/"
            f"{self.section:02d}/{self.subsection:02d}/"
        )


@dataclass
class SectionPlan:
    chapter: int
    chapter_slug: str
    chapter_title: str
    section: int
    title: str
    directory: str  # POSIX path relative to the input root
    subsections: list[SubsectionPlan] = field(default_factory=list)
    direct_articles: list[Article] = field(default_factory=list)

    @property
    def articles(self) -> list[Article]:
        nested = [article for subsection in self.subsections for article in subsection.articles]
        return nested + self.direct_articles

    @property
    def url(self) -> str:
        return f"{BASE_URL}/ai/{self.chapter:02d}-{self.chapter_slug}/{self.section:02d}/"


@dataclass(frozen=True)
class DirNode:
    """A resolvable directory target (chapter, section or subsection)."""

    directory: str  # POSIX path relative to the input root
    chapter: int
    section: int
    subsection: int | None  # ``None`` for chapter/section directories
    url: str
    label: str


@dataclass
class ResolvedLink:
    kind: str  # "article" or "directory"
    url: str
    label: str


class Migrator:
    def __init__(self, repo_root: Path, input_root: Path, attachments: Path,
                 content_root: Path, images_root: Path, manifest_path: Path,
                 renumber_prose: bool = True):
        self.repo_root = repo_root
        self.input_root = input_root
        self.attachments = attachments
        self.content_root = content_root
        self.images_root = images_root
        self.manifest_path = manifest_path
        self.renumber_prose = renumber_prose

        # English -> Chinese titles.  Applied after the plans are built but
        # before filenames/frontmatter are derived, so files, H1s and metadata
        # all agree.  Chapter titles are translated once per chapter here.
        self.title_zh = load_title_zh(repo_root / "scripts" / "title-zh.json")
        self.title_replacements = {"chapter": 0, "section": 0, "subsection": 0, "article": 0}
        self.overview_suffix_count = 0
        self.chapter_titles = {
            chapter: self._localise_title(title, "chapter")
            for _, chapter, _, title in CHAPTER_DEFS
        }

        self.sections: list[SectionPlan] = []
        self.articles: list[Article] = []
        self.file_index: dict[str, Article] = {}
        self.files_by_basename: dict[str, list[Article]] = {}
        self.files_by_norm_basename: dict[str, list[Article]] = {}
        self.dir_index: dict[str, DirNode] = {}
        self.dirs_by_basename: dict[str, list[tuple[str, DirNode]]] = {}

        self.unresolved: list[dict[str, str]] = []
        self.image_names: set[str] = set()
        self.missing_images: list[tuple[str, str]] = []
        self.missing_attachments: list[str] = []
        self.escaped_bracket_fixes = 0
        self.link_count = 0
        self.resolved_count = 0
        self.image_count = 0
        self.prose_replacements = 0
        self.prose_files: set[str] = set()
        self.leading_images_removed = 0

    # ------------------------------------------------------------------
    # Planning: source tree -> numbered articles
    # ------------------------------------------------------------------
    def _localise_title(self, title: str, kind: str) -> str:
        """Translate one generated title and record the replacement."""
        translated = self.title_zh.get(title)
        if translated is None or translated == title:
            return title
        self.title_replacements[kind] += 1
        return translated

    def plan(self) -> None:
        for dirname, chapter, slug, title in CHAPTER_DEFS:
            chapter_title = self.chapter_titles[chapter]
            chapter_dir = self.input_root / dirname
            if not chapter_dir.is_dir():
                raise SystemExit(f"missing chapter directory: {chapter_dir}")

            # Chapter-root files form section 00 (章导览) as direct articles.
            root_files = sorted(
                (p for p in chapter_dir.iterdir() if p.is_file() and p.suffix.lower() == ".md"),
                key=lambda p: natural_dir_key(p.name),
            )
            if root_files:
                section = SectionPlan(
                    chapter=chapter,
                    chapter_slug=slug,
                    chapter_title=chapter_title,
                    section=0,
                    title="章导览",
                    directory=dirname,
                )
                section.direct_articles = [
                    self._make_article(path, section, None) for path in root_files
                ]
                self._finalise_section(section)

            section_dirs = []
            for path in chapter_dir.iterdir():
                if not path.is_dir():
                    continue
                if any(p.is_file() and p.suffix.lower() == ".md" for p in path.rglob("*")):
                    section_dirs.append(path)
            section_dirs.sort(key=lambda p: natural_dir_key(p.name))

            for index, section_dir in enumerate(section_dirs, start=1):
                section = SectionPlan(
                    chapter=chapter,
                    chapter_slug=slug,
                    chapter_title=chapter_title,
                    section=index,
                    title=split_prefix(section_dir.name)[1],
                    directory=f"{dirname}/{section_dir.name}",
                )

                # Notes directly inside the section directory stay there; they
                # are numbered after the subsection indices (K + 1, K + 2, …).
                direct_files = sorted(
                    (
                        p
                        for p in section_dir.iterdir()
                        if p.is_file() and p.suffix.lower() == ".md"
                    ),
                    key=lambda p: natural_dir_key(p.name),
                )
                section.direct_articles = [
                    self._make_article(path, section, None) for path in direct_files
                ]

                # First-level child directories are the real subsections.
                subsection_dirs = [
                    p
                    for p in section_dir.iterdir()
                    if p.is_dir()
                    and any(
                        child.is_file() and child.suffix.lower() == ".md"
                        for child in p.rglob("*")
                    )
                ]
                subsection_dirs.sort(key=lambda p: natural_dir_key(p.name))
                for sub_index, subsection_dir in enumerate(subsection_dirs, start=1):
                    paths = sorted(
                        (
                            p
                            for p in subsection_dir.rglob("*")
                            if p.is_file() and p.suffix.lower() == ".md"
                        ),
                        key=lambda p: natural_dir_key(p.name),
                    )
                    self._add_subsection(
                        section,
                        subsection=sub_index,
                        title=split_prefix(subsection_dir.name)[1],
                        directory=f"{section.directory}/{subsection_dir.name}",
                        source_name=subsection_dir.name,
                        paths=paths,
                    )

                self._finalise_section(section)

        self._build_indexes()

    def _add_subsection(
        self,
        section: SectionPlan,
        subsection: int,
        title: str,
        directory: str,
        source_name: str,
        paths: Iterable[Path],
    ) -> None:
        plan = SubsectionPlan(
            chapter=section.chapter,
            chapter_slug=section.chapter_slug,
            chapter_title=section.chapter_title,
            section=section.section,
            section_title=section.title,
            subsection=subsection,
            title=title,
            directory=directory,
            source_name=source_name,
        )
        plan.articles = [self._make_article(path, section, plan) for path in paths]
        section.subsections.append(plan)

    def _make_article(
        self,
        path: Path,
        section: SectionPlan,
        subsection: SubsectionPlan | None,
    ) -> Article:
        source_rel = path.relative_to(self.input_root).as_posix()
        base_directory = subsection.directory if subsection is not None else section.directory
        rel = path.relative_to(self.input_root / base_directory).as_posix()
        parts = rel.split("/")

        is_readme = posixpath.basename(parts[-1]).lower() == "readme.md" and len(parts) == 1
        if is_readme:
            # A README is titled after the directory it describes: the
            # subsection for four-level articles, the section for direct ones.
            title = subsection.title if subsection is not None else section.title
            file_key: tuple[int, ...] = ()
        else:
            # Some source titles contained "/" and were exported as a
            # directory plus a file (e.g. ``02 GGUF.../GPU ....md``).  Join
            # the relative path back so the article keeps its full title.
            combined = strip_md("/".join(parts))
            file_key, title = split_prefix(combined)

        # Sort by every numeric prefix along the path.  This keeps notes that
        # ended up one directory deeper (titles containing "/") in their
        # original order, e.g. ``02 GGUF.../GPU ....md``.
        order_key: tuple[int, ...] = ()
        for part in parts[:-1]:
            order_key += split_prefix(part)[0]
        order_key += split_prefix(strip_md(parts[-1]))[0]

        return Article(
            source_rel=source_rel,
            chapter=section.chapter,
            chapter_slug=section.chapter_slug,
            chapter_title=section.chapter_title,
            section=section.section,
            section_title=section.title,
            subsection=subsection.subsection if subsection is not None else None,
            subsection_title=subsection.title if subsection is not None else None,
            group=subsection.source_name if subsection is not None else "",
            title=title,
            file_key=file_key,
            order_key=order_key,
            is_readme=is_readme,
        )

    def _finalise_section(self, section: SectionPlan) -> None:
        section.subsections.sort(key=lambda subsection: subsection.subsection)

        # Translate titles before filenames and frontmatter are derived from
        # them.  ``render_body`` normalises the first H1 to ``article.title``,
        # so the H1 follows the translated title automatically.
        section.chapter_title = self.chapter_titles[section.chapter]
        section.title = self._localise_title(section.title, "section")
        for subsection in section.subsections:
            subsection.chapter_title = section.chapter_title
            subsection.section_title = section.title
            subsection.title = self._localise_title(subsection.title, "subsection")
            for article in subsection.articles:
                article.chapter_title = section.chapter_title
                article.section_title = section.title
                article.subsection_title = subsection.title
                article.title = self._localise_title(article.title, "article")
        for article in section.direct_articles:
            article.chapter_title = section.chapter_title
            article.section_title = section.title
            article.title = self._localise_title(article.title, "article")

        # An article whose title equals its section/subsection title (READMEs
        # usually do) gets an " 概览" suffix so the two are distinguishable.
        # Only article titles change; section/subsection names stay as-is.
        for article in section.articles:
            parent_title = (
                article.subsection_title
                if article.subsection is not None
                else article.section_title
            )
            if article.title == parent_title:
                article.title = f"{article.title} 概览"
                self.overview_suffix_count += 1

        chapter_prefix = f"{section.chapter:02d}-{section.chapter_slug}"

        for subsection in section.subsections:
            ordered = sorted(subsection.articles, key=self._article_sort_key)
            for index, article in enumerate(ordered, start=1):
                article.number = (
                    f"{section.chapter:02d}.{section.section:02d}."
                    f"{subsection.subsection:02d}.{index:02d}"
                )
                filename = f"{index:02d} {sanitise_filename(article.title)}.md"
                article.out_rel = (
                    f"src/content/ai/{chapter_prefix}/"
                    f"{section.section:02d}/{subsection.subsection:02d}/{filename}"
                )
                article.url = (
                    f"{BASE_URL}/ai/{chapter_prefix}/"
                    f"{section.section:02d}/{subsection.subsection:02d}/{index:02d}/"
                )
            subsection.articles = ordered
            self.articles.extend(ordered)

        # Direct articles live one level up, so their article index starts
        # after the last subsection index to keep both sequences collision-free.
        direct = sorted(section.direct_articles, key=self._article_sort_key)
        first_index = len(section.subsections) + 1
        for offset, article in enumerate(direct):
            index = first_index + offset
            article.number = (
                f"{section.chapter:02d}.{section.section:02d}.{index:02d}"
            )
            filename = f"{index:02d} {sanitise_filename(article.title)}.md"
            article.out_rel = (
                f"src/content/ai/{chapter_prefix}/{section.section:02d}/{filename}"
            )
            article.url = (
                f"{BASE_URL}/ai/{chapter_prefix}/{section.section:02d}/{index:02d}/"
            )
        section.direct_articles = direct
        self.articles.extend(direct)

        self.sections.append(section)

    @staticmethod
    def _article_sort_key(article: Article) -> tuple:
        # A README is the main article of its directory and always comes first.
        return (0 if article.is_readme else 1, prefix_key(article.order_key), nfc(article.source_rel))

    def _build_indexes(self) -> None:
        # Indexes used by the wiki-link resolver (articles).
        for article in self.articles:
            key = nfc(strip_md(article.source_rel))
            self.file_index[key] = article
            basename = nfc(posixpath.basename(key))
            self.files_by_basename.setdefault(basename, []).append(article)
            self.files_by_norm_basename.setdefault(basename.replace("/", "-"), []).append(article)

        # Indexes used by the wiki-link resolver (directories).
        for dirname, chapter, slug, _title in CHAPTER_DEFS:
            self._register_dir(
                DirNode(
                    directory=dirname,
                    chapter=chapter,
                    section=0,
                    subsection=None,
                    url=f"{BASE_URL}/ai/{chapter:02d}-{slug}/",
                    label=self.chapter_titles[chapter],
                )
            )

        for section in self.sections:
            self._register_dir(
                DirNode(
                    directory=section.directory,
                    chapter=section.chapter,
                    section=section.section,
                    subsection=None,
                    url=section.url,
                    label=section.title,
                )
            )
            for subsection in section.subsections:
                self._register_dir(
                    DirNode(
                        directory=subsection.directory,
                        chapter=section.chapter,
                        section=section.section,
                        subsection=subsection.subsection,
                        url=subsection.url,
                        label=subsection.title,
                    )
                )

            if section.section == 0:
                # Section 00 is the chapter directory itself; walking it would
                # pull in every other section.
                continue

            section_path = self.input_root / section.directory
            for path in section_path.rglob("*"):
                if not path.is_dir():
                    continue
                rel = nfc(path.relative_to(self.input_root).as_posix())
                if rel in self.dir_index:
                    continue
                owner: SubsectionPlan | None = None
                for subsection in section.subsections:
                    if rel == subsection.directory or rel.startswith(subsection.directory + "/"):
                        if owner is None or len(subsection.directory) > len(owner.directory):
                            owner = subsection
                if owner is not None:
                    self._register_dir(
                        DirNode(
                            directory=rel,
                            chapter=section.chapter,
                            section=section.section,
                            subsection=owner.subsection,
                            url=owner.url,
                            label=owner.title,
                        )
                    )
                else:
                    self._register_dir(
                        DirNode(
                            directory=rel,
                            chapter=section.chapter,
                            section=section.section,
                            subsection=None,
                            url=section.url,
                            label=section.title,
                        )
                    )

    def _register_dir(self, node: DirNode) -> None:
        self.dir_index[node.directory] = node
        self.dirs_by_basename.setdefault(nfc(posixpath.basename(node.directory)), []).append(
            (node.directory, node)
        )

    # ------------------------------------------------------------------
    # Wiki link / image resolution
    # ------------------------------------------------------------------
    def normalise_target(self, raw: str) -> str:
        target = nfc(raw.strip())
        if target.startswith(OBSIDIAN_PREFIX):
            target = target[len(OBSIDIAN_PREFIX) :]
        while target.startswith("./"):
            target = target[2:]
        target = target.rstrip("/")
        return strip_md(target)

    def resolve(self, target: str, current: Article) -> ResolvedLink | None:
        if not target:
            return None

        if target in self.file_index:
            return self._article_link(self.file_index[target])
        if target in self.dir_index:
            return self._dir_link(self.dir_index[target])

        # Links written relative to the current file's directory.
        if target.startswith("../") or target.startswith("./"):
            relative = posixpath.normpath(posixpath.join(posixpath.dirname(current.source_rel), target))
            relative = nfc(relative)
            if relative in self.file_index:
                return self._article_link(self.file_index[relative])
            if relative in self.dir_index:
                return self._dir_link(self.dir_index[relative])

        # A path suffix, e.g. "3.10.2.9 Agent Implementations/00 Learning Path"
        # (the chapter directory is omitted in a few links).
        nested_files = [
            article
            for key, article in self.file_index.items()
            if key == target or key.endswith("/" + target)
        ]
        selected = self._narrow(nested_files, current)
        if selected is not None:
            return self._article_link(selected)

        nested_dirs = [
            (key, node)
            for key, node in self.dir_index.items()
            if key == target or key.endswith("/" + target)
        ]
        selected_dir = self._narrow_dirs(nested_dirs, current)
        if selected_dir is not None:
            return self._dir_link(selected_dir)

        # Last resort: a unique file name.
        basename = posixpath.basename(target)
        selected = self._narrow(self.files_by_basename.get(basename, []), current)
        if selected is not None:
            return self._article_link(selected)

        # Obsidian links sometimes spell a slash-split file name with "/",
        # while the note itself uses "-" on disk (e.g. "CI/CD" vs "CI-CD").
        normalised_basename = basename.replace("/", "-")
        selected = self._narrow(self.files_by_norm_basename.get(normalised_basename, []), current)
        if selected is not None:
            return self._article_link(selected)

        # Some targets spell punctuation differently from the file on disk
        # ("CI/CD" vs "CI-CD", "单卡/小团队" vs "单卡或小团队").  When the
        # target names an existing directory plus a numeric file prefix, that
        # pair uniquely identifies the note; use it rather than guessing by
        # fuzzy title similarity.
        selected = self._resolve_by_directory_and_number(target)
        if selected is not None:
            return self._article_link(selected)

        # Bare directory link: point at the section or subsection index page.
        candidates = self.dirs_by_basename.get(basename, [])
        selected_dir = self._narrow_dirs(candidates, current)
        if selected_dir is not None:
            return self._dir_link(selected_dir)

        return None

    def _resolve_by_directory_and_number(self, target: str) -> Article | None:
        if "/" not in target:
            return None
        best_directory = ""
        for directory in self.dir_index:
            if target.startswith(directory + "/") and len(directory) > len(best_directory):
                best_directory = directory
        if not best_directory:
            return None

        remainder = target[len(best_directory) + 1 :]
        prefix, _ = split_prefix(remainder)
        if not prefix:
            return None

        candidates = [
            article
            for article in self.file_index.values()
            if posixpath.dirname(article.source_rel) == best_directory
            and article.file_key == prefix
        ]
        unique = {article.source_rel: article for article in candidates}
        if len(unique) == 1:
            return next(iter(unique.values()))
        return None

    def _narrow(self, candidates: list[Article], current: Article) -> Article | None:
        if not candidates:
            return None
        if len(candidates) == 1:
            return candidates[0]

        scopes = [
            lambda a: posixpath.dirname(a.source_rel) == posixpath.dirname(current.source_rel),
            lambda a: (a.chapter, a.section, a.subsection, a.group)
            == (current.chapter, current.section, current.subsection, current.group),
            lambda a: (a.chapter, a.section, a.subsection)
            == (current.chapter, current.section, current.subsection),
            lambda a: (a.chapter, a.section) == (current.chapter, current.section),
            lambda a: a.chapter == current.chapter,
        ]
        for in_scope in scopes:
            scoped = [candidate for candidate in candidates if in_scope(candidate)]
            if len(scoped) == 1:
                return scoped[0]
            if len(scoped) > 1:
                return None
        return None

    def _narrow_dirs(
        self,
        candidates: list[tuple[str, DirNode]],
        current: Article,
    ) -> DirNode | None:
        if not candidates:
            return None
        unique = {node.directory: node for _, node in candidates}
        if len(unique) == 1:
            return next(iter(unique.values()))

        scopes = [
            lambda node: (node.chapter, node.section, node.subsection)
            == (current.chapter, current.section, current.subsection),
            lambda node: (node.chapter, node.section) == (current.chapter, current.section),
            lambda node: node.chapter == current.chapter,
        ]
        for in_scope in scopes:
            scoped = [node for node in unique.values() if in_scope(node)]
            if len(scoped) == 1:
                return scoped[0]
            if len(scoped) > 1:
                return None
        return None

    def _article_link(self, article: Article) -> ResolvedLink:
        return ResolvedLink("article", article.url, article.title)

    def _dir_link(self, node: DirNode) -> ResolvedLink:
        return ResolvedLink("directory", node.url, node.label)

    # ------------------------------------------------------------------
    # Rendering
    # ------------------------------------------------------------------
    def render_body(self, source_rel: str, body: str, current: Article) -> str:
        def replace(match: re.Match[str]) -> str:
            is_embed, inner = match.group(1) == "!", match.group(2)
            if is_embed:
                name = inner.split("|", 1)[0].strip()
                self.image_names.add(name)
                self.image_count += 1
                url_name = quote(name, safe="")
                return f"![]({BASE_URL}/ai/images/{url_name})"

            self.link_count += 1
            target_part, separator, alias = inner.partition("|")
            target = self.normalise_target(target_part)
            resolved = self.resolve(target, current)
            if resolved is None:
                self._record_unresolved(source_rel, match.group(0))
                # A few "links" are not note references at all (for example
                # TOML ``[[mcp_servers.<name>]]`` inside an inline code span).
                # Keep their visible text, but drop the wiki syntax so the
                # output has no residual ``[[``.
                return alias.strip() if separator and alias.strip() else target_part.strip()

            self.resolved_count += 1
            label = alias.strip() if separator and alias.strip() else resolved.label
            return f"[{escape_link_text(label)}]({resolved.url})"

        body = WIKI_RE.sub(replace, body)
        # Three notes contain the Python regex ``\[["']`` inside a fenced
        # code block.  It is not a wiki link, but it leaves a literal ``[[``
        # in the output.  ``\[(?:["']`` matches exactly the same text, so the
        # tutorial code stays valid while the output contains no ``[[``.
        before = body.count("\\[[")
        if before:
            body = body.replace("\\[[", "\\[(?:[")
            self.escaped_bracket_fixes += before
        body = body.lstrip("\n")
        lines = body.split("\n")
        for index, line in enumerate(lines):
            if not line.strip():
                continue
            if H1_RE.match(line):
                lines[index] = f"# {current.title}"
            break
        body = "\n".join(lines).rstrip() + "\n"
        # Renumber after link resolution and H1 normalisation, so the count
        # reflects what actually remains in the written article.
        if self.renumber_prose:
            body = self._renumber_prose(source_rel, body)
        return body

    def _renumber_prose(self, source_rel: str, body: str) -> str:
        """Rewrite old ``3.10.C[.S[.T]]`` prefixes in the article body.

        ``3.10.C`` becomes ``0C``, ``3.10.C.S`` becomes ``0C.0S`` and
        ``3.10.C.S.T`` becomes ``0C.0S.0T``.  Four level numbering is kept, so
        a subsection reference such as ``3.10.3.6.1`` becomes ``03.06.01``.
        Only the numeric prefix is replaced; the title that follows it is
        preserved verbatim.
        """

        def replace(match: re.Match[str]) -> str:
            parts = [f"{int(match.group(1)):02d}"]
            if match.group(2) is not None:
                parts.append(f"{int(match.group(2)):02d}")
            if match.group(3) is not None:
                parts.append(f"{int(match.group(3)):02d}")
            return ".".join(parts)

        body, count = PROSE_NUMBER_RE.subn(replace, body)
        if count:
            self.prose_replacements += count
            self.prose_files.add(source_rel)
        return body

    def _record_unresolved(self, source_rel: str, raw: str) -> None:
        self.unresolved.append({"source": source_rel, "link": raw})

    def render_article(self, article: Article, text: str) -> str:
        frontmatter, body = split_frontmatter(text)
        values = parse_frontmatter(frontmatter)
        body, leading_images = strip_leading_image_blocks(body)
        self.leading_images_removed += leading_images
        source_path = self.input_root / article.source_rel

        created = values.get("created_at") or datetime.fromtimestamp(
            source_path.stat().st_mtime
        ).strftime("%Y-%m-%d %H:%M")
        tags = [tag.strip() for tag in values.get("tags", "").split(",") if tag.strip()]
        author = values.get("author") or "iopanda"

        rendered_body = self.render_body(article.source_rel, body, article)
        lines = [
            "---",
            f"title: {yaml_scalar(article.title)}",
            f"number: {yaml_scalar(article.number)}",
            f"chapter: {article.chapter}",
            f"chapterTitle: {yaml_scalar(article.chapter_title)}",
            f"section: {article.section}",
            f"sectionTitle: {yaml_scalar(article.section_title)}",
        ]
        # Direct articles have no subsection, so those two fields are omitted
        # rather than pointing at a placeholder bucket.
        if article.subsection is not None:
            lines.extend(
                [
                    f"subsection: {article.subsection}",
                    f"subsectionTitle: {yaml_scalar(article.subsection_title or '')}",
                ]
            )
        lines.extend(
            [
                f"group: {yaml_scalar(article.group)}",
                f"created: {created}",
                f"author: {yaml_scalar(author)}",
                f"tags: {json.dumps(tags, ensure_ascii=False)}",
                f"sourceId: {yaml_scalar(article.source_id)}",
                "---",
                "",
            ]
        )
        return "\n".join(lines) + rendered_body

    # ------------------------------------------------------------------
    # Writing / verification
    # ------------------------------------------------------------------
    def write(self) -> None:
        if self.content_root.exists():
            shutil.rmtree(self.content_root)
        if self.images_root.exists():
            shutil.rmtree(self.images_root)
        self.content_root.mkdir(parents=True, exist_ok=True)
        self.images_root.mkdir(parents=True, exist_ok=True)

        for article in self.articles:
            source = self.input_root / article.source_rel
            destination = self.repo_root / article.out_rel
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(self.render_article(article, read_text(source)), encoding="utf-8")

        for name in sorted(self.image_names):
            source = self.attachments / name
            if not source.is_file():
                self.missing_attachments.append(name)
                continue
            shutil.copy2(source, self.images_root / name)

        self._write_manifest()

    def _write_manifest(self) -> None:
        chapters = []
        for _, chapter_no, slug, _title in CHAPTER_DEFS:
            sections = [s for s in self.sections if s.chapter == chapter_no]
            chapters.append(
                {
                    "chapter": chapter_no,
                    "number": f"{chapter_no:02d}",
                    "slug": slug,
                    "title": self.chapter_titles[chapter_no],
                    "articleCount": sum(len(s.articles) for s in sections),
                    "sectionCount": len(sections),
                    "subsectionCount": sum(len(s.subsections) for s in sections),
                    "directArticleCount": sum(len(s.direct_articles) for s in sections),
                    "nestedArticleCount": sum(
                        len(s.articles) - len(s.direct_articles) for s in sections
                    ),
                    "sections": [
                        {
                            "section": section.section,
                            "number": f"{section.section:02d}",
                            "title": section.title,
                            "url": section.url,
                            "articleCount": len(section.articles),
                            "directArticleCount": len(section.direct_articles),
                            "nestedArticleCount": len(section.articles) - len(section.direct_articles),
                            "subsections": [
                                {
                                    "subsection": subsection.subsection,
                                    "number": f"{subsection.subsection:02d}",
                                    "title": subsection.title,
                                    "url": subsection.url,
                                    "articleCount": len(subsection.articles),
                                    "articles": [
                                        {
                                            "number": article.number,
                                            "title": article.title,
                                            "group": article.group,
                                            "path": article.out_rel,
                                            "url": article.url,
                                            "sourceId": article.source_id,
                                        }
                                        for article in subsection.articles
                                    ],
                                }
                                for subsection in section.subsections
                            ],
                            "directArticles": [
                                {
                                    "number": article.number,
                                    "title": article.title,
                                    "group": article.group,
                                    "path": article.out_rel,
                                    "url": article.url,
                                    "sourceId": article.source_id,
                                }
                                for article in section.direct_articles
                            ],
                            "articles": [
                                {
                                    "number": article.number,
                                    "title": article.title,
                                    "subsection": article.subsection,
                                    "group": article.group,
                                    "path": article.out_rel,
                                    "url": article.url,
                                    "sourceId": article.source_id,
                                }
                                for article in section.articles
                            ],
                        }
                        for section in sections
                    ],
                }
            )

        manifest = {
            "source": "import/ai-notes",
            "baseUrl": BASE_URL,
            "totalArticles": len(self.articles),
            "totalSections": len(self.sections),
            "totalSubsections": sum(len(section.subsections) for section in self.sections),
            "totalDirectArticles": sum(len(section.direct_articles) for section in self.sections),
            "totalNestedArticles": sum(
                len(section.articles) - len(section.direct_articles)
                for section in self.sections
            ),
            "chapters": chapters,
            "images": [
                {
                    "name": name,
                    "path": f"public/ai/images/{name}",
                    "url": f"{BASE_URL}/ai/images/{quote(name, safe='')}",
                }
                for name in sorted(self.image_names)
                if name not in self.missing_attachments
            ],
            "unresolvedLinks": self.unresolved,
        }
        self.manifest_path.parent.mkdir(parents=True, exist_ok=True)
        self.manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )

    # ------------------------------------------------------------------
    # Report / acceptance checks
    # ------------------------------------------------------------------
    def verify(self, source_digest_before: str) -> bool:
        checks: list[tuple[str, bool, str]] = []

        # 1. Article and section counts.
        expected_chapters = {1: 53, 2: 79, 3: 231, 4: 137, 5: 10}
        chapter_counts = {
            chapter: sum(1 for article in self.articles if article.chapter == chapter)
            for chapter in expected_chapters
        }
        on_disk = sorted(self.content_root.rglob("*.md"))
        check1 = (
            len(self.articles) == 510
            and chapter_counts == expected_chapters
            and len(on_disk) == 510
            and len(self.sections) == 33
        )
        checks.append(
            (
                "1. articles 510 (53/79/231/137/10), sections 33",
                check1,
                f"total={len(self.articles)}, onDisk={len(on_disk)}, "
                f"sections={len(self.sections)}, chapters={chapter_counts}",
            )
        )

        # 2. Subsection total must equal the number of real subsection
        #    directories in the source tree (no placeholder buckets).
        expected_subsections = 0
        for dirname, _chapter, _slug, _title in CHAPTER_DEFS:
            chapter_dir = self.input_root / dirname
            if not chapter_dir.is_dir():
                continue
            section_dirs = [
                p
                for p in chapter_dir.iterdir()
                if p.is_dir()
                and any(c.is_file() and c.suffix.lower() == ".md" for c in p.rglob("*"))
            ]
            for section_dir in section_dirs:
                expected_subsections += sum(
                    1
                    for p in section_dir.iterdir()
                    if p.is_dir()
                    and any(c.is_file() and c.suffix.lower() == ".md" for c in p.rglob("*"))
                )
        actual_subsections = sum(len(section.subsections) for section in self.sections)
        no_zero_dirs = not any(
            subsection.subsection == 0
            for section in self.sections
            for subsection in section.subsections
        )
        check2 = actual_subsections == expected_subsections and no_zero_dirs
        checks.append(
            (
                "2. subsections = real subsection directories",
                check2,
                f"expected={expected_subsections}, actual={actual_subsections}, "
                f"noZero={no_zero_dirs}",
            )
        )

        # 3. Every article is either three-part (direct) or four-part
        #    (nested), and every direct index comes after the section's K.
        sections_by_key = {(s.chapter, s.section): s for s in self.sections}
        direct_count = 0
        nested_count = 0
        bad_direct_numbers: list[str] = []
        for article in self.articles:
            parts = article.number.split(".")
            if len(parts) == 3:
                direct_count += 1
                section = sections_by_key[(article.chapter, article.section)]
                if article.subsection is not None or int(parts[2]) <= len(section.subsections):
                    bad_direct_numbers.append(article.out_rel)
            elif len(parts) == 4:
                nested_count += 1
                if article.subsection is None:
                    bad_direct_numbers.append(article.out_rel)
            else:
                bad_direct_numbers.append(article.out_rel)
        check3 = (
            direct_count + nested_count == 510
            and not bad_direct_numbers
            and direct_count == sum(len(section.direct_articles) for section in self.sections)
        )
        checks.append(
            (
                "3. 3-part direct + 4-part nested = 510, direct index > K",
                check3,
                f"direct={direct_count}, nested={nested_count}, "
                f"bad={len(bad_direct_numbers)}",
            )
        )

        # 4. The placeholder label must be gone from every generated file.
        placeholder_hits: list[str] = []
        for path in [*on_disk, self.manifest_path]:
            if "本节文章" in path.read_text(encoding="utf-8"):
                placeholder_hits.append(str(path.relative_to(self.repo_root)))
        check4 = not placeholder_hits
        checks.append(
            (
                "4. no '本节文章' anywhere",
                check4,
                f"files={len(placeholder_hits)}",
            )
        )

        # 5. No residual "[[" and no broken internal links.
        files_with_brackets: list[str] = []
        broken_links: list[tuple[str, str]] = []
        article_urls = {article.url for article in self.articles}
        dir_urls: dict[str, str] = {}
        for _dirname, chapter, slug, _title in CHAPTER_DEFS:
            dir_urls[f"{BASE_URL}/ai/{chapter:02d}-{slug}/"] = f"src/content/ai/{chapter:02d}-{slug}"
        for section in self.sections:
            dir_urls[section.url] = (
                f"src/content/ai/{section.chapter:02d}-{section.chapter_slug}/"
                f"{section.section:02d}"
            )
            for subsection in section.subsections:
                dir_urls[subsection.url] = (
                    f"src/content/ai/{section.chapter:02d}-{section.chapter_slug}/"
                    f"{section.section:02d}/{subsection.subsection:02d}"
                )

        for path in on_disk:
            text = path.read_text(encoding="utf-8")
            if "[[" in text:
                files_with_brackets.append(str(path.relative_to(self.repo_root)))
            _, body = split_frontmatter(text)
            for match in MARKDOWN_LINK_RE.finditer(body):
                # Mirrors the browser's decodeURIComponent look-up.
                url = unquote(match.group(1)).split("#", 1)[0].split("?", 1)[0]
                if url.startswith("/ai/images/"):
                    if not (self.repo_root / "public" / url.lstrip("/")).is_file():
                        broken_links.append((str(path.relative_to(self.repo_root)), url))
                    continue
                if url in article_urls:
                    continue
                directory = dir_urls.get(url)
                if directory is not None and (self.repo_root / directory).is_dir():
                    continue
                broken_links.append((str(path.relative_to(self.repo_root)), url))

        check5 = not files_with_brackets and not broken_links
        detail5 = (
            f"'[[' files={len(files_with_brackets)}, broken internal links={len(broken_links)}"
        )
        if broken_links:
            detail5 += "; first=" + ", ".join(f"{source} -> {url}" for source, url in broken_links[:5])
        checks.append(("5. no '[[' and no broken internal links", check5, detail5))

        # 6. Frontmatter parses; numbers match the article level and are
        #    unique inside their section.
        bad_frontmatter: list[str] = []
        bad_numbers: list[str] = []
        duplicate_numbers: list[str] = []
        seen_numbers: dict[tuple[int, int], set[str]] = defaultdict(set)
        required_common = {
            "title", "number", "chapter", "chapterTitle", "section",
            "sectionTitle", "group", "created", "author", "tags", "sourceId",
        }

        for article in self.articles:
            path = self.repo_root / article.out_rel
            text = path.read_text(encoding="utf-8")
            frontmatter, _ = split_frontmatter(text)
            data: dict = {}
            parsed = False
            if frontmatter is not None:
                try:
                    if yaml is not None:
                        loaded = yaml.safe_load(frontmatter)
                        data = loaded if isinstance(loaded, dict) else {}
                        parsed = isinstance(loaded, dict)
                    else:  # pragma: no cover - PyYAML is available in this repo.
                        data = parse_frontmatter(frontmatter)
                        parsed = bool(data)
                except Exception:
                    parsed = False
            if not parsed or not required_common.issubset(data):
                bad_frontmatter.append(article.out_rel)
                continue

            if article.subsection is None:
                # Direct articles must not carry placeholder subsection fields.
                if data.get("subsection") is not None or data.get("subsectionTitle") is not None:
                    bad_frontmatter.append(article.out_rel)
                    continue
            elif (
                data.get("subsection") != article.subsection
                or data.get("subsectionTitle") != (article.subsection_title or "")
            ):
                bad_frontmatter.append(article.out_rel)
                continue

            number = str(data.get("number", ""))
            if not NUMBER_RE.match(number):
                bad_numbers.append(article.out_rel)
                continue
            parts = [int(part) for part in number.split(".")]
            path_parts = article.out_rel.split("/")
            if article.subsection is None:
                expected_parts = [article.chapter, article.section, parts[2]]
                expected_len = 6
            else:
                expected_parts = [
                    article.chapter,
                    article.section,
                    article.subsection,
                    parts[3],
                ]
                expected_len = 7

            path_chapter = path_parts[3]
            path_section = int(path_parts[4])
            filename_index = int(path_parts[-1].split(" ", 1)[0])
            expected_index = parts[-1]
            if (
                len(path_parts) != expected_len
                or parts != expected_parts
                or path_section != parts[1]
                or filename_index != expected_index
                or not path_chapter.startswith(f"{parts[0]:02d}-")
                or (article.subsection is not None and int(path_parts[5]) != article.subsection)
            ):
                bad_numbers.append(article.out_rel)
                continue

            section_key = (article.chapter, article.section)
            if number in seen_numbers[section_key]:
                duplicate_numbers.append(article.out_rel)
            seen_numbers[section_key].add(number)

        check6 = not bad_frontmatter and not bad_numbers and not duplicate_numbers
        checks.append(
            (
                "6. frontmatter parses, numbers match level, unique per section",
                check6,
                f"badFrontmatter={len(bad_frontmatter)}, badNumbers={len(bad_numbers)}, "
                f"duplicates={len(duplicate_numbers)}",
            )
        )

        # 7. No old "3.10." numbering in bodies; input tree unchanged.
        prose_leftovers: list[str] = []
        for path in on_disk:
            _, body = split_frontmatter(path.read_text(encoding="utf-8"))
            if "3.10." in body:
                prose_leftovers.append(str(path.relative_to(self.repo_root)))
        digest_after = tree_digest(self.input_root)
        input_unchanged = digest_after == source_digest_before
        check7 = not prose_leftovers and input_unchanged
        checks.append(
            (
                "7. no '3.10.' in bodies, import/ai-notes unchanged",
                check7,
                f"proseFiles={len(prose_leftovers)}, inputUnchanged={input_unchanged}, "
                f"sha256={digest_after[:16]}…",
            )
        )

        # Extra: no legacy base URL anywhere in generated output.
        legacy = [
            str(path.relative_to(self.repo_root))
            for path in [*on_disk, self.manifest_path]
            if "iopanda-blog" in path.read_text(encoding="utf-8")
        ]

        print()
        print("Acceptance checks")
        print("-----------------")
        for name, ok, detail in checks:
            print(f"  [{'PASS' if ok else 'FAIL'}] {name}: {detail}")
        if legacy:
            print(f"  [WARN] 'iopanda-blog' found in: {legacy}")
        return all(ok for _, ok, _ in checks) and not legacy

    def report(self) -> None:
        print(f"articles: {len(self.articles)}")
        print()
        print("chapter                         sections  subsections  articles")
        print("----------------------------------------------------------------")
        for _, chapter_no, _, _title in CHAPTER_DEFS:
            sections = [s for s in self.sections if s.chapter == chapter_no]
            subsections = sum(len(section.subsections) for section in sections)
            count = sum(len(section.articles) for section in sections)
            title = self.chapter_titles[chapter_no]
            print(f"{chapter_no:02d} {title:<27} {len(sections):>8}  {subsections:>11}  {count:>8}")
        print("----------------------------------------------------------------")
        print(
            f"   {'total':<27} {len(self.sections):>8}  "
            f"{sum(len(s.subsections) for s in self.sections):>11}  {len(self.articles):>8}"
        )
        print()
        replaced = self.title_replacements
        print(
            "titles translated: "
            f"chapters={replaced['chapter']} sections={replaced['section']} "
            f"subsections={replaced['subsection']} articles={replaced['article']}"
        )
        print(f"articles with ' 概览' suffix: {self.overview_suffix_count}")
        print()
        print(f"leading images removed: {self.leading_images_removed}")
        print(f"images copied: {len(self.image_names) - len(self.missing_attachments)}")
        print(f"wiki links: {self.link_count} ({self.resolved_count} resolved)")
        print(f"escaped-regex bracket fixes: {self.escaped_bracket_fixes}")
        if self.renumber_prose:
            print(
                f"prose renumbering: {self.prose_replacements} replacements "
                f"in {len(self.prose_files)} files"
            )
        else:
            print("prose renumbering: disabled")
        print(f"unresolved wiki links: {len(self.unresolved)}")
        for item in self.unresolved:
            print(f"  {item['source']}: {item['link']}")
        if self.missing_attachments:
            print("missing attachments:", file=sys.stderr)
            for name in self.missing_attachments:
                print(f"  {name}", file=sys.stderr)

        if self.articles:
            sample = self.articles[0]
            print()
            print("sample article")
            print(f"  path: {sample.out_rel}")
            print(f"  url:  {sample.url}")
            print(f"  number: {sample.number}")


def sanitise_filename(title: str) -> str:
    """Keep titles readable while avoiding path separators."""
    return title.replace("/", "／").replace("\\", "＼").replace("\x00", "").strip()


def yaml_scalar(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def escape_link_text(value: str) -> str:
    return value.replace("\\", "\\\\").replace("[", "\\[").replace("]", "\\]")


def parse_args() -> argparse.Namespace:
    repo_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=repo_root / "import/ai-notes")
    parser.add_argument("--attachments", type=Path, default=Path(os.path.expanduser(ATTACHMENT_DIR_DEFAULT)))
    parser.add_argument("--content", type=Path, default=repo_root / "src/content/ai")
    parser.add_argument("--images", type=Path, default=repo_root / "public/ai/images")
    parser.add_argument("--manifest", type=Path, default=repo_root / "src/data/ai-manifest.json")
    parser.add_argument(
        "--renumber-prose",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="rewrite old 3.10.C[.S[.T]] numbers in article bodies (default: on)",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    repo_root = Path(__file__).resolve().parent.parent
    input_root = args.input.resolve()
    source_digest_before = tree_digest(input_root)
    migrator = Migrator(
        repo_root=repo_root,
        input_root=input_root,
        attachments=args.attachments.resolve(),
        content_root=args.content.resolve(),
        images_root=args.images.resolve(),
        manifest_path=args.manifest.resolve(),
        renumber_prose=args.renumber_prose,
    )
    migrator.plan()
    migrator.write()
    migrator.report()
    ok = migrator.verify(source_digest_before)
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())

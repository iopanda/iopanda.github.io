#!/usr/bin/env python3
"""Migrate the Obsidian AI notes into numbered Astro content.

The input tree is read-only.  Running this script repeatedly rebuilds
``src/content/ai`` and ``public/ai/images`` from scratch, so the result is
deterministic and safe to re-run.

The output uses the original directory hierarchy with four numbering levels::

    chapter.section.subsection.article
    ``3.10.3 Frameworks/3.10.3.1 Agent Frameworks/01 LangGraph/01 ....md``
    -> ``src/content/ai/03-frameworks/01/01/02 ....md``

Chapter-root notes form section ``00`` (章导览).  Notes placed directly inside
a section directory form subsection ``00`` (本节文章).  A README directly
inside a subsection directory is its first article.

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
NUMBER_RE = re.compile(r"^\d{2}\.\d{2}\.\d{2}\.\d{2}$")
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
    subsection: int
    subsection_title: str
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

    @property
    def articles(self) -> list[Article]:
        return [article for subsection in self.subsections for article in subsection.articles]

    @property
    def url(self) -> str:
        return f"{BASE_URL}/ai/{self.chapter:02d}-{self.chapter_slug}/{self.section:02d}/"


@dataclass(frozen=True)
class DirNode:
    """A resolvable directory target (chapter, section or subsection)."""

    directory: str  # POSIX path relative to the input root
    chapter: int
    section: int
    subsection: int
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
    def plan(self) -> None:
        for dirname, chapter, slug, title in CHAPTER_DEFS:
            chapter_dir = self.input_root / dirname
            if not chapter_dir.is_dir():
                raise SystemExit(f"missing chapter directory: {chapter_dir}")

            # Chapter-root files form section 00 (章导览); their notes are
            # placed in subsection 00 because they sit directly in the
            # section directory.
            root_files = sorted(
                (p for p in chapter_dir.iterdir() if p.is_file() and p.suffix.lower() == ".md"),
                key=lambda p: natural_dir_key(p.name),
            )
            if root_files:
                section = SectionPlan(
                    chapter=chapter,
                    chapter_slug=slug,
                    chapter_title=title,
                    section=0,
                    title="章导览",
                    directory=dirname,
                )
                self._add_subsection(
                    section,
                    subsection=0,
                    title="本节文章",
                    directory=dirname,
                    source_name="",
                    paths=root_files,
                )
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
                    chapter_title=title,
                    section=index,
                    title=split_prefix(section_dir.name)[1],
                    directory=f"{dirname}/{section_dir.name}",
                )

                # Notes directly inside the section directory -> subsection 00.
                direct_files = sorted(
                    (
                        p
                        for p in section_dir.iterdir()
                        if p.is_file() and p.suffix.lower() == ".md"
                    ),
                    key=lambda p: natural_dir_key(p.name),
                )
                if direct_files:
                    self._add_subsection(
                        section,
                        subsection=0,
                        title="本节文章",
                        directory=section.directory,
                        source_name="",
                        paths=direct_files,
                    )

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
        self, path: Path, section: SectionPlan, subsection: SubsectionPlan
    ) -> Article:
        source_rel = path.relative_to(self.input_root).as_posix()
        rel = path.relative_to(self.input_root / subsection.directory).as_posix()
        parts = rel.split("/")

        is_readme = posixpath.basename(parts[-1]).lower() == "readme.md" and len(parts) == 1
        if is_readme:
            # A README inside a subsection is titled after its directory;
            # a README at the section root keeps the section title.
            title = subsection.title if subsection.subsection > 0 else section.title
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

        group = subsection.source_name if subsection.subsection > 0 else ""

        return Article(
            source_rel=source_rel,
            chapter=section.chapter,
            chapter_slug=section.chapter_slug,
            chapter_title=section.chapter_title,
            section=section.section,
            section_title=section.title,
            subsection=subsection.subsection,
            subsection_title=subsection.title,
            group=group,
            title=title,
            file_key=file_key,
            order_key=order_key,
            is_readme=is_readme,
        )

    def _finalise_section(self, section: SectionPlan) -> None:
        section.subsections.sort(key=lambda subsection: subsection.subsection)
        for subsection in section.subsections:
            ordered = sorted(subsection.articles, key=self._article_sort_key)
            for index, article in enumerate(ordered, start=1):
                article.number = (
                    f"{article.chapter:02d}.{article.section:02d}."
                    f"{article.subsection:02d}.{index:02d}"
                )
                filename = f"{index:02d} {sanitise_filename(article.title)}.md"
                article.out_rel = (
                    f"src/content/ai/{article.chapter:02d}-{article.chapter_slug}/"
                    f"{article.section:02d}/{article.subsection:02d}/{filename}"
                )
                article.url = (
                    f"{BASE_URL}/ai/{article.chapter:02d}-{article.chapter_slug}/"
                    f"{article.section:02d}/{article.subsection:02d}/{index:02d}/"
                )
            subsection.articles = ordered
            self.articles.extend(ordered)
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
        for dirname, chapter, slug, title in CHAPTER_DEFS:
            self._register_dir(
                DirNode(
                    directory=dirname,
                    chapter=chapter,
                    section=0,
                    subsection=0,
                    url=f"{BASE_URL}/ai/{chapter:02d}-{slug}/",
                    label=title,
                )
            )

        for section in self.sections:
            self._register_dir(
                DirNode(
                    directory=section.directory,
                    chapter=section.chapter,
                    section=section.section,
                    subsection=0,
                    url=section.url,
                    label=section.title,
                )
            )
            for subsection in section.subsections:
                if subsection.subsection == 0:
                    # Subsection 00 shares the section directory.
                    continue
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
                    if subsection.subsection == 0:
                        continue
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
                            subsection=0,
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
            f"subsection: {article.subsection}",
            f"subsectionTitle: {yaml_scalar(article.subsection_title)}",
            f"group: {yaml_scalar(article.group)}",
            f"created: {created}",
            f"author: {yaml_scalar(author)}",
            f"tags: {json.dumps(tags, ensure_ascii=False)}",
            f"sourceId: {yaml_scalar(article.source_id)}",
            "---",
            "",
        ]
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
        for _, chapter_no, slug, title in CHAPTER_DEFS:
            sections = [s for s in self.sections if s.chapter == chapter_no]
            chapters.append(
                {
                    "chapter": chapter_no,
                    "number": f"{chapter_no:02d}",
                    "slug": slug,
                    "title": title,
                    "articleCount": sum(len(s.articles) for s in sections),
                    "sectionCount": len(sections),
                    "subsectionCount": sum(len(s.subsections) for s in sections),
                    "sections": [
                        {
                            "section": section.section,
                            "number": f"{section.section:02d}",
                            "title": section.title,
                            "url": section.url,
                            "articleCount": len(section.articles),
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

        # 1. Article count.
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
        )
        checks.append(
            (
                "1. articles 510 with chapter counts 53/79/231/137/10",
                check1,
                f"total={len(self.articles)}, onDisk={len(on_disk)}, chapters={chapter_counts}",
            )
        )

        # 2. Section count.
        check2 = len(self.sections) == 33
        checks.append(("2. sections 33 (31 + 2 chapter guides)", check2, f"actual={len(self.sections)}"))

        # 3. Subsection total = direct subsection dirs + 00 for sections with
        #    notes directly inside the section directory.
        expected_subsections = 0
        for dirname, chapter, _, _ in CHAPTER_DEFS:
            chapter_dir = self.input_root / dirname
            if any(p.is_file() and p.suffix.lower() == ".md" for p in chapter_dir.iterdir()):
                expected_subsections += 1  # chapter guide section 00
            section_dirs = [
                p
                for p in chapter_dir.iterdir()
                if p.is_dir()
                and any(c.is_file() and c.suffix.lower() == ".md" for c in p.rglob("*"))
            ]
            for section_dir in section_dirs:
                if any(
                    p.is_file() and p.suffix.lower() == ".md"
                    for p in section_dir.iterdir()
                ):
                    expected_subsections += 1
                expected_subsections += sum(
                    1
                    for p in section_dir.iterdir()
                    if p.is_dir()
                    and any(c.is_file() and c.suffix.lower() == ".md" for c in p.rglob("*"))
                )
        actual_subsections = sum(len(section.subsections) for section in self.sections)
        check3 = actual_subsections == expected_subsections
        checks.append(
            (
                "3. subsections = subsection dirs + section-00 buckets",
                check3,
                f"expected={expected_subsections}, actual={actual_subsections}",
            )
        )

        # 4. No residual "[[" and no broken internal links.
        files_with_brackets: list[str] = []
        broken_links: list[tuple[str, str]] = []
        article_urls = {article.url for article in self.articles}
        dir_urls: dict[str, str] = {}
        for dirname, chapter, slug, _ in CHAPTER_DEFS:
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

        check4 = not files_with_brackets and not broken_links
        detail4 = (
            f"'[[' files={len(files_with_brackets)}, broken internal links={len(broken_links)}"
        )
        if broken_links:
            detail4 += "; first=" + ", ".join(f"{source} -> {url}" for source, url in broken_links[:5])
        checks.append(("4. no '[[' and no broken internal links", check4, detail4))

        # 5. Frontmatter parses; numbers are four-part and contiguous.
        bad_frontmatter: list[str] = []
        bad_numbers: list[str] = []
        sections_by_chapter: dict[int, set[int]] = defaultdict(set)
        subsections_by_section: dict[tuple[int, int], set[int]] = defaultdict(set)
        articles_by_subsection: dict[tuple[int, int, int], set[int]] = defaultdict(set)

        for article in self.articles:
            path = self.repo_root / article.out_rel
            text = path.read_text(encoding="utf-8")
            frontmatter, _ = split_frontmatter(text)
            data: dict = {}
            if frontmatter is not None:
                try:
                    if yaml is not None:
                        loaded = yaml.safe_load(frontmatter)
                        data = loaded if isinstance(loaded, dict) else {}
                    else:  # pragma: no cover - PyYAML is available in this repo.
                        data = parse_frontmatter(frontmatter)
                except Exception:
                    data = {}
            required = {
                "title", "number", "chapter", "chapterTitle", "section",
                "sectionTitle", "subsection", "subsectionTitle", "group",
                "created", "author", "tags", "sourceId",
            }
            if not required.issubset(data):
                bad_frontmatter.append(article.out_rel)
                continue

            number = str(data.get("number", ""))
            if not NUMBER_RE.match(number):
                bad_numbers.append(article.out_rel)
                continue
            parts = [int(part) for part in number.split(".")]
            expected_parts = [
                article.chapter,
                article.section,
                article.subsection,
                int(number.split(".")[3]),
            ]
            path_parts = article.out_rel.split("/")
            path_chapter = path_parts[3]
            path_section = int(path_parts[4])
            path_subsection = int(path_parts[5])
            filename_index = int(path_parts[6].split(" ", 1)[0])
            if (
                parts != expected_parts
                or path_section != parts[1]
                or path_subsection != parts[2]
                or filename_index != parts[3]
                or not path_chapter.startswith(f"{parts[0]:02d}-")
            ):
                bad_numbers.append(article.out_rel)
                continue

            sections_by_chapter[article.chapter].add(article.section)
            subsections_by_section[(article.chapter, article.section)].add(article.subsection)
            articles_by_subsection[(article.chapter, article.section, article.subsection)].add(parts[3])

        # "Contiguous" means no gaps.  A chapter without chapter-root notes
        # starts at section 01, while sections/subsections that do have direct
        # notes start at 00; both are valid.
        contiguous = True
        for values in sections_by_chapter.values():
            if sorted(values) != list(range(min(values), max(values) + 1)):
                contiguous = False
        for values in subsections_by_section.values():
            if sorted(values) != list(range(min(values), max(values) + 1)):
                contiguous = False
        for values in articles_by_subsection.values():
            if sorted(values) != list(range(min(values), max(values) + 1)):
                contiguous = False

        check5 = not bad_frontmatter and not bad_numbers and contiguous
        checks.append(
            (
                "5. frontmatter parses, number 4-part and contiguous",
                check5,
                f"badFrontmatter={len(bad_frontmatter)}, badNumbers={len(bad_numbers)}, "
                f"contiguous={contiguous}",
            )
        )

        # 6. No "3.10." left in article bodies.
        prose_leftovers: list[str] = []
        for path in on_disk:
            _, body = split_frontmatter(path.read_text(encoding="utf-8"))
            if "3.10." in body:
                prose_leftovers.append(str(path.relative_to(self.repo_root)))
        check6 = not prose_leftovers
        checks.append(
            (
                "6. no '3.10.' left in bodies",
                check6,
                f"files={len(prose_leftovers)}",
            )
        )

        # 7. Input tree unchanged (hash taken before planning/writing).
        digest_after = tree_digest(self.input_root)
        check7 = digest_after == source_digest_before
        checks.append(
            (
                "7. import/ai-notes unchanged",
                check7,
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
        for _, chapter_no, _, title in CHAPTER_DEFS:
            sections = [s for s in self.sections if s.chapter == chapter_no]
            subsections = sum(len(section.subsections) for section in sections)
            count = sum(len(section.articles) for section in sections)
            print(f"{chapter_no:02d} {title:<27} {len(sections):>8}  {subsections:>11}  {count:>8}")
        print("----------------------------------------------------------------")
        print(
            f"   {'total':<27} {len(self.sections):>8}  "
            f"{sum(len(s.subsections) for s in self.sections):>11}  {len(self.articles):>8}"
        )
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

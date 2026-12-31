#!/usr/bin/env bash
# Install iopanda's AGENT.md — one file that points your agent at the
# skills and knowledge base on https://iopanda.github.io/
#
# The skills themselves are NOT copied locally. AGENT.md references
# them by URL, so your agent always reads the current version:
#   https://iopanda.github.io/skills/coding/SKILL.md
#   https://iopanda.github.io/skills/architecture/SKILL.md
#   https://iopanda.github.io/skills/design-principles/SKILL.md
#   https://iopanda.github.io/skills/project-goals/SKILL.md
#   https://iopanda.github.io/skills/empirical-research/SKILL.md
#
# Usage:
#   curl -fsSL https://iopanda.github.io/skills/install.sh | bash
#       -> writes ./AGENTS.md
#   curl -fsSL https://iopanda.github.io/skills/install.sh | bash -s -- --claude
#       -> writes ./CLAUDE.md
#   ./install.sh [--claude] [--target DIR] [--force]
set -euo pipefail

BASE="${SKILLS_BASE:-https://iopanda.github.io}"
NAME="AGENTS.md"
TARGET="."
FORCE=0

usage() {
  echo "Usage: install.sh [--claude] [--target DIR] [--force]"
  echo "Installs AGENTS.md (or CLAUDE.md with --claude) referencing"
  echo "iopanda's skills by URL. Skills are not copied locally."
}

while [ $# -gt 0 ]; do
  case "$1" in
    --claude) NAME="CLAUDE.md"; shift ;;
    --target) TARGET="$2"; shift 2 ;;
    --force) FORCE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 1 ;;
  esac
done

command -v curl >/dev/null || { echo "curl is required" >&2; exit 1; }

dest="$TARGET/$NAME"
if [ -e "$dest" ] && [ "$FORCE" -ne 1 ]; then
  echo "$dest already exists. Re-run with --force to overwrite," >&2
  echo "or merge manually: $BASE/AGENT.md" >&2
  exit 1
fi

mkdir -p "$TARGET"
curl -fsSL "$BASE/AGENT.md" -o "$dest"
echo "installed $dest"
echo
echo "Your agent will read skills directly from $BASE/skills/ —"
echo "always the current version, nothing to update locally."

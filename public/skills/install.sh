#!/usr/bin/env bash
# Install iopanda's agent skills from https://iopanda.github.io/skills/
#
# Usage:
#   curl -fsSL https://iopanda.github.io/skills/install.sh | bash
#   curl -fsSL https://iopanda.github.io/skills/install.sh | bash -s -- coding architecture
#   ./install.sh [skill ...] [--target DIR]
#
# Default target: ./.agents/skills (override with --target or SKILLS_DIR).
# With no skill names, installs all skills. Existing files are overwritten
# only for the skills being installed; nothing else is touched.
set -euo pipefail

BASE="${SKILLS_BASE:-https://iopanda.github.io/skills}"
TARGET="${SKILLS_DIR:-./.agents/skills}"

# skill:space-separated file list (relative to the skill directory)
declare -A FILES=(
  [coding]="SKILL.md references/trellis.md references/feedback-loops.md references/review-checklist.md"
  [architecture]="SKILL.md references/adr-template.md references/nfr-checklist.md references/patterns.md references/review.md"
  [design-principles]="SKILL.md"
  [project-goals]="SKILL.md"
  [empirical-research]="SKILL.md"
)

usage() {
  echo "Usage: install.sh [skill ...] [--target DIR]"
  echo "Skills: ${!FILES[*]}"
  echo "Default: install all skills into ./.agents/skills"
}

SKILLS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "Unknown option: $1" >&2; usage >&2; exit 1 ;;
    *) SKILLS+=("$1"); shift ;;
  esac
done
[ ${#SKILLS[@]} -eq 0 ] && SKILLS=("${!FILES[@]}")

command -v curl >/dev/null || { echo "curl is required" >&2; exit 1; }

for skill in "${SKILLS[@]}"; do
  if [ -z "${FILES[$skill]:-}" ]; then
    echo "Unknown skill: $skill (available: ${!FILES[*]})" >&2
    exit 1
  fi
  for file in ${FILES[$skill]}; do
    dest="$TARGET/$skill/$file"
    mkdir -p "$(dirname "$dest")"
    curl -fsSL "$BASE/$skill/$file" -o "$dest"
    echo "installed $dest"
  done
done

echo
echo "Done. Skills are in $TARGET"
echo "Point your agent at them, or fetch https://iopanda.github.io/AGENT.md"
echo "for the full index of skills and the knowledge base behind them."

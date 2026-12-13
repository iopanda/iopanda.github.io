#!/usr/bin/env bash
# 把 dist/ 发布到 gh-pages 分支（Pages 的发布源）。
# 不需要 GitHub Actions，因此在账号 billing lock 期间也能更新站点。
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

echo "==> 构建"
npm run build

if [ ! -f "$ROOT/dist/index.html" ]; then
  echo "构建产物缺少 dist/index.html，终止发布" >&2
  exit 1
fi

ORIGIN="$(git remote get-url origin)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "==> 准备 gh-pages 内容"
cp -R "$ROOT/dist/." "$TMP/"
touch "$TMP/.nojekyll"

cd "$TMP"
git init -q
git add -A
git commit -qm "deploy: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git remote add origin "$ORIGIN"

echo "==> 推送到 $ORIGIN 的 gh-pages"
git push --force origin HEAD:gh-pages

echo "==> 完成。Pages 会在几十秒内根据 gh-pages 重新构建：https://iopanda.github.io/"

#!/bin/bash
# 用法：./tools/publish.sh <git仓库地址> [分支名]
# 例：./tools/publish.sh https://github.com/你的用户名/rainy-cafe.git
set -e
URL="$1"; BRANCH="${2:-main}"
if [ -z "$URL" ]; then echo "用法: ./tools/publish.sh <git仓库地址>"; exit 1; fi
cd "$(dirname "$0")/.."
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || git init -q
git add -A
git diff --cached --quiet || git commit -q -m "chore: 发布快照"
git branch -M "$BRANCH"
if git remote get-url origin >/dev/null 2>&1; then git remote set-url origin "$URL"; else git remote add origin "$URL"; fi
git push -u origin "$BRANCH"
echo ""
echo "已推送。接下来在 GitHub 仓库里开启 Pages："
echo "  Settings -> Pages -> Source: Deploy from a branch -> $BRANCH / (root) -> Save"
echo "  稍等 1-2 分钟，地址形如 https://<用户名>.github.io/rainy-cafe/"

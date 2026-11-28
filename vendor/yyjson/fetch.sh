#!/usr/bin/env bash
# Fetches yyjson at a pinned commit into src/.
# android/app/src/main/cpp/gateway/CMakeLists.txt compiles it into libisocord_gateway.so.
# Usage: vendor/yyjson/fetch.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/src"
COMMIT=6447536015f3d600f3d65323b10976103b337ca7

if [ ! -d "$SRC/.git" ]; then
    git init -q "$SRC"
    git -C "$SRC" remote add origin https://github.com/ibireme/yyjson.git
fi
if [ "$(git -C "$SRC" rev-parse -q --verify HEAD)" != "$COMMIT" ]; then
    git -C "$SRC" fetch -q --depth 1 origin "$COMMIT"
    git -C "$SRC" checkout -q --force FETCH_HEAD
fi
echo "fetched yyjson $COMMIT"

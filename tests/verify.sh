#!/bin/bash
# 一行输出：跑完所有自测，绿则一行，红则打印失败项 JSON
cd "$(dirname "$0")/.." || exit 1
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
URL="http://127.0.0.1:8791/index.html"
run() { # $1=query $2=attr
  "$CH" --headless=new --no-sandbox --no-first-run --disable-crash-reporter \
    --enable-unsafe-swiftshader --user-data-dir=/tmp/cdv_$RANDOM --virtual-time-budget=15000 \
    --dump-dom "$URL?$1=1&v=$(date +%s%N)" 2>/dev/null \
  | grep -o "data-$2=\"[^\"]*\"" | head -1 | sed 's/&quot;/"/g'
}
fail=""
chk() { # $1=name $2=query $3=attr $4=grep
  local r; r=$(run "$2" "$3")
  if echo "$r" | grep -q "$4"; then printf "%s ✓ " "$1"; else printf "%s ✗ " "$1"; fail="$fail\n$1: $r"; fi
}
chk QA     qa       qa      '"err":\[\]'
chk walk   walk     walk    '"passed":true'
chk shop   shop     shop    '"passed":true'
chk stairs stairs   stairs  '"passed":true'
chk clash  clash    clash   '"remainingPairs":0'
chk combo  combo    combo   '"err":\[\]'
chk eggs   eggs     eggs    '"found":10.*"uniqueEffects":10.*"settlement":true.*"err":\[\]'
chk stylebench stylebench stylebench '"ok":true'
chk styleink    "style=ink&x"   style   '"ink"'
chk stylemanga  "style=sketch&x" style '"manga"'   # 改名 manga 后 ?style=sketch 仍兼容
echo ""; printf "interact(需CDP) ~ "
if [ -n "$fail" ]; then echo -e "FAILED:$fail" | head -40; exit 1; fi
echo "ALL GREEN"

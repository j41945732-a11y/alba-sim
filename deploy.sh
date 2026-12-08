#!/bin/bash
# 알바체험 배포: 빌드 번호를 올려 모듈 URL 을 갱신하고 main·gh-pages 에 올린다.
set -e
cd "$(dirname "$0")"
B=$(( $(cat build.txt 2>/dev/null || echo 1) + 1 ))
echo "$B" > build.txt
# 모듈 import 의 ?v= 번호 갱신
find assets/js -name '*.js' -print0 | xargs -0 sed -i -E "s/\.js\?v=[0-9]+/.js?v=$B/g"
# 엔트리 스크립트 갱신
sed -i -E "s|assets/js/app\.js\?v=[0-9]+|assets/js/app.js?v=$B|" index.html
sed -i -E "s|assets/js/admin\.js\?v=[0-9]+|assets/js/admin.js?v=$B|" admin/index.html
# CSS 갱신
find assets/css -name "*.css" -print0 | xargs -0 sed -i -E "s/\?v=[0-9]+//g"
sed -i -E "s|assets/css/([a-z]+)\.css(\?v=[0-9]+)?|assets/css/\1.css?v=$B|g" index.html admin/index.html
git add -A
git -c user.email=j41945732@gmail.com -c user.name="j41945732-a11y" commit -qm "${1:-ALBA SIM 배포 v$B}" || true
git push -q origin main
git push -q origin main:gh-pages
echo "deployed build $B"

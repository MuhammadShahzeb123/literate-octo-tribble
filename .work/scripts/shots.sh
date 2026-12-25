#!/bin/bash
# usage: shots.sh prefix ; every page+viewport runs in its own browser, in parallel
cd "$(dirname "$0")/../.."; B=http://127.0.0.1:8099
python3 .work/scripts/shoot_one.py $B $1 index 8 mobile 9341 &
python3 .work/scripts/shoot_one.py $B $1 index 8 desktop 9342 &
python3 .work/scripts/shoot_one.py $B $1 app 3 mobile 9343 &
python3 .work/scripts/shoot_one.py $B $1 app 2 desktop 9344 &
wait; cd .work/shots
for d in mobile desktop; do n=4; python3 ../scripts/sheet.py s-$d-a.png $1-index-$d-{0,1,2,3}.png & python3 ../scripts/sheet.py s-$d-b.png $1-index-$d-{4,5,6,7}.png & done
python3 ../scripts/sheet.py s-app.png $1-app-mobile-{0,1,2}.png $1-app-desktop-0.png & wait

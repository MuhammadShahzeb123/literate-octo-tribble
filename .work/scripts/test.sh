#!/bin/bash
cd "$(dirname "$0")/../.."
timeout 90 python3 .work/scripts/interact.py 9351 wire > .work/i-wire.log 2>&1 &
timeout 90 python3 .work/scripts/interact.py 9352 misc > .work/i-misc.log 2>&1 &
timeout 90 python3 .work/scripts/interact.py 9353 room > .work/i-room.log 2>&1 &
timeout 90 python3 .work/scripts/interact.py 9354 widths > .work/i-widths.log 2>&1 &
wait; for s in wire misc widths room; do echo "== $s"; cat .work/i-$s.log; done
cd .work/shots
python3 ../scripts/sheet.py x1.png i-burned.png i-demo.png i-vault{1,2,3}.png &
python3 ../scripts/sheet.py x2.png i-dock.png i-nav.png i-light0.png i-light1.png i-w320.png &
python3 ../scripts/sheet.py x3.png r-invite.png r-verify.png r-live.png r-drawer.png r-theme.png & wait

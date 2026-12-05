#!/bin/bash
pre=$1; pdf=$2; p=$3
mkdir -p pages/$pre
out=pages/$pre/p$(printf %03d $p)
[ -s $out.txt ] && exit 0
pdftoppm -r 300 -png -f $p -l $p "$pdf" $out >/dev/null 2>&1
img=$(ls $out-*.png | head -1)
r=$(python3 col.py "$img" $out); [ "${r%% *}" = "-1" ] && r=$(python3 col.py "$img" $out 0.40)
set -- $r
if [ "$1" != "-1" ]; then
  tesseract $out-L.png $out-L --tessdata-dir ../ocr/td -l por --psm 4 >/dev/null 2>&1
  tesseract $out-R.png $out-R --tessdata-dir ../ocr/td -l por --psm 4 >/dev/null 2>&1
  cat $out-L.txt $out-R.txt > $out.tmp && rm -f $out-L.txt $out-R.txt && mv $out.tmp $out.txt
else
  echo "$pre $p sem colunas" >> nocol.log
  cp ../ocr/pages/$pre/p$(printf %03d $p).txt $out.txt
fi
rm -f $out*.png

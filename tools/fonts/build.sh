#!/bin/bash
# Calligraphy fonts for titles and photo frames, cut down to the characters the game shows in them (tools/fonts/chars.mts).
# Fonts (SIL Open Font License): Ma Shan Zheng (楷) and Zhi Mang Xing (行) from github.com/google/fonts (ofl/).
# Needs: pip install fonttools brotli; the two .ttf files in $FONTS (default /tmp/fonts).
set -e
FONTS=${FONTS:-/tmp/fonts}
cd "$(dirname "$0")/../.."
npx tsx tools/fonts/chars.mts > "$FONTS/chars.txt"
for f in MaShanZheng ZhiMangXing; do
  pyftsubset "$FONTS/$f-Regular.ttf" --text-file="$FONTS/chars.txt" --flavor=woff2 --output-file="public/fonts/$f.woff2" --no-hinting --desubroutinize
done
ls -la public/fonts

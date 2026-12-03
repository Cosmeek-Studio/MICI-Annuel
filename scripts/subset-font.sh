#!/usr/bin/env sh
# Police principale réduite aux caractères utiles (latin, ponctuation française, flèches) : 156 Ko → ~78 Ko.
# Source complète dans design/fonts/. À relancer avec la police sous licence définitive :
#   pip install fonttools brotli && sh scripts/subset-font.sh design/fonts/<police>.woff2
set -e
SRC=${1:-design/fonts/TTForsVariableTrial.woff2}
pyftsubset "$SRC" \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0152-0153,U+0178,U+02C6,U+02DC,U+2009,U+200A,U+2010-2014,U+2018-201E,U+2022,U+2026,U+202F,U+2039,U+203A,U+20AC,U+2122,U+2190-2199,U+2715,U+00B7" \
  --layout-features='*' --flavor=woff2 --output-file=src/fonts/TTForsVariableTrial.woff2
ls -l src/fonts/TTForsVariableTrial.woff2

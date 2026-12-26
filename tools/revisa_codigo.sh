#!/bin/sh
# Revisa el código del juego: errores de sintaxis, variables que no existen y código anulado sin querer por un comentario «//» puesto en medio de una línea.
# Uso: sh tools/revisa_codigo.sh   (necesita Node; la primera vez descarga ESLint)
cd "$(dirname "$0")/../juego/js" || exit 1
mal=0
for f in *.js; do node --check "$f" || mal=1; done
CFG=$(mktemp -d); cat > "$CFG/c.json" <<'J'
{"root":true,"env":{"browser":true,"es2022":true},"parserOptions":{"ecmaVersion":2022},"globals":{"BRR":"readonly","Dos":"readonly","showDirectoryPicker":"readonly"},
"rules":{"no-undef":2,"no-unreachable":2,"no-const-assign":2,"no-dupe-args":2,"no-dupe-keys":2,"no-duplicate-case":2,"no-func-assign":2,"no-unsafe-negation":2,"use-isnan":2,"valid-typeof":2,"no-dupe-else-if":2}}
J
npx --yes eslint@8 --quiet --no-eslintrc -c "$CFG/c.json" --ignore-pattern '*_data.js' --ignore-pattern 'dos/*' --no-error-on-unmatched-pattern ./*.js || mal=1
# un comentario que lleva dentro «const x = …;» casi siempre es código que se ha quedado pegado detrás
P=$(grep -nE "[;{}][[:space:]]*// .*[^\"'\`]\b(const|let) [a-zA-Z_{\[][^\"'\`]* = .*;" $(ls *.js | grep -v _data) | cut -c1-160); if [ -n "$P" ]; then echo "$P"; echo "↑ ¿código anulado por un comentario?"; mal=1; fi
rm -rf "$CFG"; [ $mal = 0 ] && echo "Todo bien"; exit $mal

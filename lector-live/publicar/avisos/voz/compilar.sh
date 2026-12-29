#!/bin/bash
# Vuelve a crear voz.wasm. Hace falta: pip install ziglang, y las carpetas svox (svox 1.0+git20130326 de Ubuntu) y aac (vo-aacenc 0.1.3).
# Uso: compilar.sh carpeta-con-svox-y-aac
set -euo pipefail
A="$(cd "$(dirname "$0")" && pwd)"; cd "$1"
grep -q voz_fopen svox/pico/lib/picopal.c || { sed -i 's/(picopal_File) fopen(/(picopal_File) voz_fopen(/' svox/pico/lib/picopal.c; sed -i '42a FILE *voz_fopen(const char *, const char *);' svox/pico/lib/picopal.h; }
python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O2 -s -w -fno-sanitize=all -fno-strict-aliasing -fwrapv -fsigned-char -Wl,-z,stack-size=524288 \
  -Dlinux -Wno-incompatible-pointer-types -Wno-implicit-function-declaration -Wno-int-conversion -Isvox/pico/lib -Iaac/common/include -Iaac/aacenc/inc -Iaac/aacenc/basic_op \
  "$A/voz.c" svox/pico/lib/*.c aac/aacenc/src/*.c aac/aacenc/basic_op/*.c aac/common/cmnMemory.c -o "$A/../../../web/motor/voz.wasm"

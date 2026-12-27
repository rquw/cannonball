#!/bin/sh
# Builds cannon.wasm. Needs zig (or `pip install ziglang`): ZIG="python3 -m ziglang" ./build.sh
cd "$(dirname "$0")" && ${ZIG:-zig} c++ -target wasm32-wasi -mexec-model=reactor -std=c++20 -O3 -msimd128 -fno-math-errno -fno-exceptions -fno-rtti -Wno-psabi \
  Koerper.cpp Burgen.cpp Loeser.cpp Schritt.cpp Statik.cpp Spiel.cpp -Wl,--export-dynamic -Wl,--initial-memory=100663296 -Wl,-z,stack-size=1048576 -s -o ../cannon.wasm && ls -l ../cannon.wasm

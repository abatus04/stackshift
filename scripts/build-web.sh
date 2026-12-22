#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to a WASI SDK installation}"
mkdir -p site
cp web/* site/
"$WASI_SDK_PATH/bin/clang++" -std=c++20 -O3 -DNDEBUG -fno-exceptions -fno-rtti \
  -Iinclude src/yard.cpp src/search.cpp src/browser.cpp -mexec-model=reactor \
  -Wl,--export=run -Wl,--export=input_ptr -Wl,--strip-all -Wl,-z,stack-size=1048576 \
  -o site/solver.wasm
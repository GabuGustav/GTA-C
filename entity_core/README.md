# EntityCore (working name)

A reusable GTA Connected server native module for entity registration, state management, and synchronization logic.

**Status:** bootstrap skeleton only. No entity synchronization is implemented yet.

## Current bootstrap API

The module currently registers the provisional namespace `module.entitycore`:

- `module.entitycore.version()`
- `module.entitycore.api_version()`
- `module.entitycore.ready()`

These functions only verify module loading and script-callable API registration. They do not imply that entity synchronization is operational.

## Build

Requires CMake 3.20+ and a C++17 compiler. The project rejects non-64-bit builds.

### Windows x64 (Visual Studio)

```powershell
cmake -S entity_core -B entity_core/build/windows-x64 -A x64
cmake --build entity_core/build/windows-x64 --config Release
```

### Linux x64

```bash
cmake -S entity_core -B entity_core/build/linux-x64 -DCMAKE_BUILD_TYPE=Release
cmake --build entity_core/build/linux-x64 --config Release
```

Install places the resulting module in a `modules` directory relative to the chosen install prefix. The server's exact module `src` path must be checked against the target 1.7.3 package before publishing installation instructions.

## SDK

The GalacticC SDK headers are vendored under `sdk/` from the official `gtaconnected/gtac-module-sdk` repository. The vendored upstream headers need explicit standard-library includes on current MSVC/GCC toolchains (`<stddef.h>` for `size_t`, and `<stdint.h>` plus `<cstring>` for UUID types/comparison). The helper header also has two local integration corrections: its module context pointer is declared `extern` so all translation units share the same module context, with the single definition in `src/main.cpp`; and failed module registration clears that pointer to avoid leaving a dangling global. API callbacks must name their raw native-state parameter `pState` because the upstream `SDK_ENDTRY` macro refers to that identifier.

The SDK license is retained at `sdk/LICENSE`.

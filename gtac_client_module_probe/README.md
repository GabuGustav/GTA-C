# GTA Connected Client Module Probe

A deliberately small x86 DLL used to verify the GTA Connected client module lifecycle and client-side scripting registration.

It does not hook GTA IV, scan game memory, load IDE files, or modify vehicles.

## What it tests

1. The client loads the DLL.
2. GTA Connected calls the exported `RegisterModule` entry point.
3. The module registers the `client_probe` namespace.
4. The module exposes `module.client_probe.ping()`.
5. GTA Connected calls the exported `UnregisterModule` entry point when unloading.

The module writes `client_module_probe.log` beside the DLL, falling back to the Windows temporary directory if the module folder is not writable. It also sends a message through the SDK module logger after successful registration.

## Requirements

- Visual Studio 2022 with **Desktop development with C++**.
- CMake.
- A Windows x86/Win32 build environment.
- The SDK headers already present in `gtac_addon_loader/sdk/`.

GTA IV is a 32-bit process, so this probe explicitly rejects x64 builds.

## Build

Run these commands from the repository root in a Developer PowerShell for Visual Studio 2022:

```powershell
cmake -S .\gtac_client_module_probe -B .\build\client-module-probe -A Win32
cmake --build .\build\client-module-probe --config Release
```

Expected output DLL:

```
build\client-module-probe\out\client_module_probe.dll
```

If CMake reports that the build is 64-bit, delete the build directory and configure again with `-A Win32`.

## Install and test

1. Close GTA Connected and GTA IV.
2. Copy `client_module_probe.dll` into the **client's module-loading directory** used by your GTA Connected installation. Do not put it in a server resource folder; client module DLLs are installed separately.
3. Start GTA Connected and join a server.
4. Check for `client_module_probe.log` beside the DLL. If that directory is not writable, check your Windows temporary directory (open `%TEMP%` in File Explorer).

Expected log progression:

- `RegisterModule exported entry point called.`
- `ModuleRegister entered.`
- `Registered script function: module.client_probe.ping()`
- `RegisterModule completed successfully.`

From a client-side JavaScript context, invoke:

```js
module.client_probe.ping()
```

It should return:

```
client module probe: alive
```

The log should then contain:

```
JavaScript called module.client_probe.ping()
```

On unload, the log should contain `UnregisterModule exported entry point called.`

The exact client module directory and the available client-side JavaScript execution method depend on the GTA Connected client installation. This probe does not assume a resource can distribute or load the DLL.

## Interpreting results

- **No log file:** the DLL may not have been discovered/loaded, or the client may not have called its entry point. Confirm the install directory and module loading configuration.
- **Only the RegisterModule entry log:** the DLL loaded and the entry point was called, but SDK registration did not complete.
- **Registration success but no ping log:** the module registered, but the client-side script call was not executed or did not resolve to this namespace.
- **Ping log appears:** module loading, SDK registration, and client-side callback invocation are all confirmed.

This is a lifecycle/API probe only. It does not yet establish that the module can call GTA IV engine internals.

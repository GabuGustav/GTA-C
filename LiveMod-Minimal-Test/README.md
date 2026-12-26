# LiveMod Minimal Test

This is an isolated test resource for the GTA Connected `gta.liveMods.load("mod")` loading pattern.

It deliberately does not use the ELS resource, the ELS catalog, `gta.liveMods.loadAssets`, replacement police models, or an IMG archive.

## Contents

- `mod/content.dat` references the test IDE, handling, and carcols files.
- `mod/vehicles.ide` registers only `lapd1`.
- `mod/vehicles/lapd1.wft` and `lapd1.wtd` are the existing LAPD1 assets reused from `ELS-test`.
- `client.js` loads `mod/content.dat` when this resource is ready and exposes one test command.

## Test

1. Start this resource on a GTA IV client.
2. Check the client console for the `[LiveMod-Minimal]` load result and LiveMod parser output.
3. Run `/lapd1test` in chat.
4. Check whether LAPD1 appears and whether the client console reports a successful `gta.createVehicle` call.
5. Stop the resource to test unloading the same `mod` directory.

## Diagnostic intent

The important variable is the LiveMod entry point: this resource passes the containing mod directory, `mod`, to `gta.liveMods.load`; the runtime appends `content.dat` itself. It does not assume that a `true` return means every referenced definition was parsed successfully; the client console output must be checked.

The content paths use the resource-root-relative `mods:/mod/...` form so the test files are addressed explicitly from this resource's layout. If the parser reports those files missing, that result is evidence about path resolution, not proof that the content-file argument itself is invalid.

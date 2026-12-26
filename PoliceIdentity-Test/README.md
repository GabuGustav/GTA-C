# Police Identity Asset Override Test

This resource is an isolated experiment. It reuses the LAPD1 WFT/WTD asset blobs, but registers and loads them under the existing GTA IV model name `police`.

## Test procedure

1. Start this resource by itself (stop LiveMod-Minimal-Test first).
2. Check the console for successful `gta.liveMods.load('mod')` and `loadAssets('mod/vehicles')` output.
3. Run `/policeidentity`.
4. Inspect the spawned vehicle's body. It should display the LAPD1 custom model if the asset override took effect.
5. Check the automatic `isEmergencyServicesVehicle` output.
6. Run `/policeidentitysiren` and check whether the native siren state changes.

## Interpretation

- Custom LAPD1 body + emergency classification true: the existing police model identity can carry the custom assets and preserves emergency classification.
- Stock police body + emergency classification true: the LiveMod asset override did not replace the already-installed stock model; this run is inconclusive about custom body identity.
- Custom LAPD1 body + classification false: unexpected result; capture the full console output.

This experiment does not modify ELS-test or the existing minimal test resource.

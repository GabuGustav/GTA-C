# GTA IV Addon Vehicle Loading and Module Findings

**Status:** Findings through 2026-12-26  
**Working resource:** `ELS-test/` on the `resources` branch  
**Purpose:** Load LAPD addon vehicles as independent models without replacing GTA IV's stock vehicles.

## 1. Confirmed working LiveMod loading sequence

The standalone `LiveMod-Minimal-Test` resource established this sequence in-game:

1. `gta.liveMods.load("mod")`
2. `gta.liveMods.loadAssets("mod/vehicles")`
3. Request the model with `natives.requestModel(modelHash)`.
4. Wait until `natives.hasModelLoaded(modelHash)` returns true.
5. Create it with `gta.createVehicle(modelHash | 0, spawnPos)`.

The test produced a successful data load, asset load, and vehicle creation. The LAPD1 body appeared in the world and was drivable.

Important details:

- Pass the LiveMod directory (`"mod"`), not `"mod/content.dat"`. The loader appends `/content.dat` itself.
- Load the IDE/data definitions before mounting the loose vehicle assets.
- The content file used by the working minimal test was:

```text
CARCOLS mods:/mod/carcols.dat
IDE mods:/mod/vehicles.ide
HANDLING mods:/mod/handling.dat
```

- The minimal test did not need an IMG registration for its loose `.wft`/`.wtd` vehicle assets.
- The ELS resource now follows the same ordering: `gta.liveMods.load("mods/lapd_pack")` before `gta.liveMods.loadAssets("mods/lapd_pack/vehicles")`.

## 2. ELS resource changes

The existing ELS resource had its LiveMod calls in the reverse order: assets first, definitions second. It also contained a duplicate `loadAssetsWithRetry` declaration, meaning the later declaration silently replaced the earlier one.

The resource has been corrected to:

- Load the LiveMod definitions first.
- Retry data loading and loose-asset mounting separately.
- Stop and report failure if definitions or assets do not load.
- Request the four addon models and report CDIMAGE/RAM state.
- Unload the mounted assets and data when the resource stops.

The model definitions now use their matching handling IDs:

| Model | Handling ID | Game name |
|---|---|---|
| `lapd1` | `LAPD1` | `POLICE` |
| `lapd2` | `LAPD2` | `POLICE` |
| `lapd3` | `LAPD3` | `POLICE` |
| `lapd4` | `LAPD4` | `POLICE` |

The `GameName` field being `POLICE` does **not** make an addon model an emergency-services vehicle. The model identity remains `lapd1`, `lapd2`, etc.

## 3. Preventing stock vehicle replacement

The ELS manifest previously included:

- `vehicles/police.wft` and `vehicles/police.wtd`
- `vehicles/police2.wft` and `vehicles/police2.wtd`
- The `lapd_pack.img` archive

The `police` files were copies of the LAPD2 model assets, and the `police2` files were copies of the LAPD4 model assets. Loading those names replaces the corresponding stock vehicle identities.

The manifest no longer registers those files or the IMG archive, and the redundant replacement assets/archive have been removed from the ELS resource. Only `lapd1` through `lapd4` are mounted as addon model names.

**Expected result:** the addon models can be requested by their own names without intentionally replacing the stock `police` or `police2` assets. The updated resource still needs an in-game regression test to confirm all four models spawn on the target server/client build.

## 4. Emergency classification and siren findings

The following behaviour was observed in the minimal LiveMod test:

| Test vehicle | `isEmergencyServicesVehicle` | Native siren toggle |
|---|---:|---|
| Addon `lapd1` | `false` | Did not switch on |
| Stock `police` | `true` | Switched from false to true |

The `vehicle.siren` property also failed to enable the addon siren but worked on the stock police vehicle.

Changing the addon IDE `GameName` to `POLICE` and/or assigning the stock `POLICE` handling ID did not give the addon model emergency classification.

A separate identity-replacement experiment proved that loading LAPD model assets under the existing `police` model identity produces an emergency-classified, siren-capable vehicle. That is a replacement, not an independent addon. Other vehicles using the `police` identity also receive that replacement body. It is therefore **not** the solution selected for ELS.

No ZolikaPatch installation was present during these tests. Do not assume ZolikaPatch-specific IDE flags are available.

### External GTA IV extension evidence

A third-party GTA IV plugin documents configurable additional police, NOOSE, FIB, ambulance and helicopter model lists, plus population-group registration. Its listing says additional police models require ZolikaPatch for siren support and documents compatibility with GTA IV 1.0.7.0/1.0.8.0. This is evidence that the underlying game can be extended by external code/configuration; it is not evidence of a built-in GTA Connected registration API.

- [Cargrp.dat/pedgrp.dat Limit Extender + Addon Taxis/Emergency](https://www.gtainside.com/gta4/mods/script-mods-e-g-lua-and-asi/221587-cargrp-dat-pedgrp-dat-limit-extender-addon-taxis-emergency)

## 5. GTA Connected native/API findings

The GTA Connected GTA IV native reference documents:

- `natives.isEmergencyServicesVehicle(Vehicle)` — query only.
- `natives.isCarSirenOn(Vehicle)` — query only.
- `natives.switchCarSiren(Vehicle, bool)` — siren control.
- `natives.createEmergencyServicesCar(...)` and related creation natives.

These do not constitute a documented API for registering arbitrary model hashes as emergency-service models. No supported `registerEmergencyVehicleModel`-style API was found in the inspected GTA Connected native reference.

The existence of `createEmergencyServicesCar` does not, by itself, prove that it registers arbitrary addon model identities.

References:
- [GTA Connected GTA IV native reference](https://wiki.gtaconnected.com/Client/Natives/IV/All)
- [GTA IV native browser](https://gtac-native-browser.vercel.app/)

## 6. Current ELS addon spawn architecture

The ELS catalogue marks `lapd1`–`lapd4` as addon entries. The server validates the requested model against that catalogue and broadcasts the addon spawn event. Each client requests the model, creates its local vehicle instance, and exchanges transform updates through the resource's network events.

This is a resource-level replicated addon approach. The server coordinates and validates the spawn request/state, but the physical addon vehicle instances are created locally on clients; they are not ordinary server-created `gta.createVehicle` elements. The existing base-game vehicle path remains separate and continues to use server-side `gta.createVehicle`.

The current `clientAddonReady` map records each client's model readiness report. The current server code does not yet use that map as a hard spawn gate.

## 7. Module support decision: server module only

**There is no supported GTA Connected native client-module target to build or deploy. Client modules were discontinued. The supported C++ module work for this project is server-side only.**

Consequences:

- Do not continue the experimental x86 `client_module_probe.dll` as a deployable GTA Connected client module. Its successful compilation only proved that a DLL could be built; it did not establish a supported client loading path.
- Client-side game operations for ELS remain ordinary resource JavaScript scripts declared in `meta.xml`. A client resource script is not a C++ client module.
- Future native C++ functionality should be investigated as a **server module**, using the GTA Connected module SDK and its server module lifecycle.
- The existing authentication module is the repository example of a server module using the SDK module interface and exported registration lifecycle.
- A standalone DLL that calls GTA IV internal addresses is not automatically a GTA Connected server module. The old `addon_loader.dll` uses a game-internal address and must not be confused with the supported server-module SDK path.

The next module task should therefore start from the server module SDK and a narrowly scoped server-side capability. It should not resume client-module probing.

## 8. Known limitations / next validation

- Confirm in-game that all four addon models load and spawn from the ELS F3 spawner and `/v lapd1` through `/v lapd4`.
- Confirm stock `police` and `police2` retain their original models after the resource starts.
- Confirm multiple clients each create and see the same addon spawn, and that transform updates remain stable.
- Emergency classification and native sirens are still not solved for independent addon identities. For now, addon vehicles may behave as civilian vehicles at the GTA IV engine level; ELS must not assume native emergency classification.
- Do not reintroduce `police.wft`, `police.wtd`, `police2.wft`, or `police2.wtd` into the resource manifest as a workaround.

## 9. Reproducible investigation branches

- [LiveMod minimal loading test](https://github.com/GabuGustav/GTA-C/tree/test/livemod-content-dat-minimal)
- [Police identity asset override experiment](https://github.com/GabuGustav/GTA-C/tree/test/police-identity-asset-override)
- [Current ELS resource](https://github.com/GabuGustav/GTA-C/tree/resources/ELS-test)

These branches are experimental evidence and should not be treated as proof of unsupported APIs.

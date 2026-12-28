# GTA Connected add-on police cars: progress (28 Dec 2026)

Setup: Windows laptop, GTA Connected running GTA IV retail 1.0.8.0 from `...\\GTAIV\\Retail`.

"Seen in game" = confirmed by a log or by testing. "From client code" = read from Client.dll, not tested.

## What works (seen in game)
- `gta.liveMods.load("<folder>")` reads `<folder>/content.dat`; lines use `mods:/<folder>/file`.
- IDE, HANDLING, CARCOLS and IMG lines loaded together: handling read, 4 colour sets, 8 car files, 0 waiting.
- Add-on `lapd1` / `lapd2` spawned, created by the client with
  `requestModel` -> `loadAllObjectsNow` -> `natives.createCar(hash, pos, true)`.
- Server-owned add-on cars are created with `gta.createVehicle`; pass the Jenkins model hash as a signed 32-bit integer (`hash | 0`). This is required for hashes above 2147483647, including `lapd1` and `lapd3`. The resource now centralizes this conversion in `getSignedModelHash()` and logs both representations.

## EntityCore M3 integration test (runtime-verified)
- ELS-test reads the loaded `module.entitycore` API.
- On resource startup, it enumerates existing vehicles with `getElementsByType(ELEMENT_VEHICLE)` and calls `discover_entity(id, "vehicle")`.
- Immediately after ELS creates a server-owned vehicle, it submits that vehicle's actual `veh.id` to EntityCore.
- `OnElementDestroy` removes the corresponding ID from EntityCore with `unregister_entity`.
- Runtime test confirmed API availability, startup scan, successful discovery for spawned police vehicles, and registry removal when a vehicle is destroyed.
- All 21 registry smoke-resource checks passed. This is a resource-to-module integration test; the module itself does not enumerate GTA Connected elements.

## Previous findings
- `gta.setTrafficEnabled` does not exist on IV; `gta.trafficDensity` worked.
- The add-on was not treated as a police car: horn push for siren did not work, and
  `switchCarSiren` left `isCarSirenOn` off.
- The script-driven lights (vehicle extras and coronas) avoid needing the game to treat
  the car as police. This does not provide siren sound.

## Working mod layout
    lapd/content.dat
        IDE mods:/lapd/vehicles.ide
        HANDLING mods:/lapd/handling.dat
        CARCOLS mods:/lapd/carcols.dat
        IMG mods:/lapd/files
        VEHICLEAUDIO <model> POLICE
    lapd/vehicles.ide   (a `cars` section ending in `end`)
    lapd/handling.dat  (new handling name, ends with `;the end`)
    lapd/carcols.dat   (a `car3` section ending in `end`)
    lapd/files/        (`<model>.wft` and `<model>.wtd`)

Every one of these files must be a `<file type="client">` in meta.xml.

## Current ELS-test behavior
- Add-on cars are created by the server, then registered with the server-side ELS ownership map.
- Light stages are shared through the server by vehicle ID.
- EntityCore tracks discovered server vehicle IDs; it does not create vehicles or replicate them.

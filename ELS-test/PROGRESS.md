# GTA Connected add-on police cars: progress (27 Dec 2026)

Setup: Windows laptop, GTA Connected running GTA IV retail 1.0.8.0 from `...\GTAIV\Retail`.

"Seen in game" = confirmed by a log or by testing. "From client code" = read from Client.dll, not tested.

## What works (seen in game)
- `gta.liveMods.load("<folder>")` reads `<folder>/content.dat`; lines use `mods:/<folder>/file`.
- IDE, HANDLING, CARCOLS and IMG lines loaded together: handling read, 4 colour sets, 8 car files, 0 waiting.
- Add-on `lapd1` / `lapd2` spawned, created by the client with
  `requestModel` -> `loadAllObjectsNow` -> `natives.createCar(hash, pos, true)`.

## What we learned
- `0 of its 0 models` is normal: that message counts only `objs` / `tobj` lines (from client code).
- A model's IDE must be loaded before its WFT/WTD files (from client code).
- `gta.setTrafficEnabled` does not exist on IV; `gta.trafficDensity` worked.
- The add-on was not treated as a police car: horn push for siren did not work, and
  `switchCarSiren` left `isCarSirenOn` off.

## Working mod layout
    lapd/content.dat
        IDE mods:/lapd/vehicles.ide
        HANDLING mods:/lapd/handling.dat
        CARCOLS mods:/lapd/carcols.dat
        IMG mods:/lapd/files
        VEHICLEAUDIO <model> POLICE
    lapd/vehicles.ide   (a `cars` section ending in `end`)
    lapd/handling.dat   (new handling name, ends with `;the end`)
    lapd/carcols.dat    (a `car3` section ending in `end`)
    lapd/files/         (<model>.wft and <model>.wtd)
Every one of these files must be a `<file type="client">` in meta.xml.

## Not confirmed
- Server-side `gta.createVehicle` with the loaded add-on (server-owned cars).
- Whether `VEHICLEAUDIO` changes the horn or siren sound.
- Whether the names police3/4 or police5/6 get sirens or lights.

## ASI route (paused)
- GTA Connected loads ZolikaPatch.asi and ZMenuIV.asi by name, and has code that reads
  `gtac_plugins.txt` (from client code).
- A log-only test ASI did not load, although Windows could load it. Cause unknown.
  The Process Monitor check was inconclusive because of a wrong filter.
- Next step if wanted: ask the GTA Connected developers whether custom ASIs are allowed.

## Review of ELS-test (read only, not run)
1. `content.dat` points to `mods:/vehicles.ide` etc. Loading "mods/lapd_pack" should need
   `mods:/mods/lapd_pack/vehicles.ide` (same for handling.dat and carcols.dat).
2. `els:spawnAddon` goes to every client and each one calls `createCar(..., true)`,
   so N players would likely get N copies of the car.
3. `content.dat` has no `VEHICLEAUDIO` lines.
4. `carcols.dat` uses `car` with three colours; our working file used `car3`.
5. `police3`, `police4`, `policeb` are listed as EFLC cars; they may not exist in base GTA IV.
6. `modules/addon_loader.dll` is not referenced in meta.xml.

The script-driven lights (vehicle extras and coronas) avoid needing the game to treat the
car as police. That is a promising route for lights. It does not provide siren sound.

## Update applied to this resource (not yet tested)
- `content.dat`: full `mods:/mods/lapd_pack/` paths, `IMG` line, `VEHICLEAUDIO` lines.
- `carcols.dat` now uses `car3`; data files tidied to the tested format.
- One `gta.liveMods.load` call; `loadAssets` removed.
- Add-on cars are created once, by the requesting player, then registered with the server.
- Light stages are shared through the server by vehicle id (needs a two-player test).
- `police3`, `police4`, `policeb` removed from the catalogue.
The review points above describe the resource as it was before this update.

## Server-owned add-on cars (27 Dec)
- `gta.createVehicle` works with add-on models. The earlier failure was the hash: lapd1 and
  lapd3 hash above 2147483647 and arrived as -2147483648. Send `hash | 0`.
- lapd2 (hash below that) had already appeared on the client before the fix.
- The local-copy mirroring was removed. Earlier notes saying add-ons cannot be server-synced are wrong.
- Untested: lapd1/lapd3 after the fix, a second player, a late joiner.

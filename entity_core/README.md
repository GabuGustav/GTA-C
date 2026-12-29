# EntityCore (working name)

A reusable GTA Connected server native module for entity registration, metadata, state management, and synchronization logic.

**Current status:** M1 and M2 have been verified by the user on GTA Connected 1.7.3. M3 is underway; its first increment adds UUID primary keys, runtime generations, and persistent player/principal owner-key references. The new identity increment builds and passes CTest on Windows x64 and Linux x64 in GitHub Actions; the expanded server smoke test is still pending.

## Bootstrap API

- module.entitycore.version()
- module.entitycore.api_version()
- module.entitycore.ready()
- module.entitycore.generate_key() returns a new UUIDv4 string for trusted server-side resources to use as a persistent principal key.

## Entity registry API

The server resource supplies the signed 32-bit GTA Connected element ID. EntityCore treats that as a runtime lookup handle, not the entity primary key. Each registration also receives a UUIDv4 `entity_key` and a per-runtime-ID `generation`. The pair `(id, generation)` distinguishes lifetimes if a runtime ID is reused; `entity_key` is the opaque primary key intended for references and future database persistence. The module stores identity and metadata; it does not dereference GTA Connected elements or enumerate the server world itself. `generate_key()` exposes the same UUIDv4 generator for server-side resources that need a persistent principal key; it does not persist that key or authenticate the client.

- register_entity(id, profile, owner_resource)
  - Explicitly registers a resource-created entity.
  - Returns "registered", "already_registered", "invalid_input", or "generation_exhausted".
  - Duplicate explicit registration does not overwrite the original record.
- discover_entity(id, profile)
  - Adds or refreshes a record discovered by a server resource's documented element enumeration.
  - Returns "registered", "updated", "unchanged", "protected_by_explicit_registration", "invalid_input", or "generation_exhausted".
  - Discovery never overwrites an explicitly registered record.
- unregister_entity(id) returns a boolean.
- get_entity_by_key(entity_key) returns an entity dictionary or null.
- unregister_entity_by_key(entity_key) returns a boolean.
- has_entity(id) returns a boolean.
- get_entity(id) returns an entity dictionary or null.
- set_entity_owner(entity_key, owner_key) returns a boolean; the child entity must be registered and owner_key must be a UUID-form persistent principal key. The principal does not need a live ped record.
- clear_entity_owner(entity_key) returns a boolean.
- list_entities() returns entity dictionaries ordered by ID.
- entity_count() returns the current record count.
- set_metadata(id, resource_namespace, key, value) returns a boolean.
- get_metadata(id, resource_namespace, key) returns a string or null.
- remove_metadata(id, resource_namespace, key) returns a boolean.

Entity dictionaries contain entity_key, id, generation, owner_key, profile, owner_resource, registration_source, and a nested metadata dictionary. An empty owner_key means no owner is assigned. owner_key is a persistent principal key (normally supplied by the authentication/player-identity resource), not the transient player-ped entity key; it is intentionally retained when a player ped is destroyed or disconnected. The resource/database layer is responsible for validating that the principal exists. Metadata is isolated by resource namespace so independent resources do not overwrite each other's keys.

Input limits: profile names up to 64 bytes; resource/metadata namespaces and keys up to 128 bytes; metadata values up to 2048 bytes. Empty profiles, resource names, namespaces, and keys are rejected. Entity ID zero is not specially reserved by the registry. IDs are currently accepted as signed 32-bit integer values; this range still needs confirmation against the target server's element IDs.

The generated UUID identifies this EntityCore record across its runtime lifetime. A future database-backed resource can persist and restore that key when hydrating a persistent entity; merely rediscovering an entity after a server/module restart creates a new key. Player account identity must remain distinct from a transient player-ped record unless the authentication resource explicitly restores a persistent key. The module cannot infer which resource made a native-module call. The server resource must enforce resource-specific authorization before calling unregister or metadata functions. Discovery and destruction scanning also remain the responsibility of the server resource.

## Tests

### Native registry unit test

CMake builds entity_core_registry_tests when BUILD_TESTING is enabled (enabled by default through CTest). Run:

    ctest --test-dir entity_core/build/windows-x64 -C Release --output-on-failure

The test covers explicit registration, duplicate handling, discovery updates, protection of explicit records, UUID generation and uniqueness, UUID primary-key lookup, runtime-ID generation increments after reuse, persistent owner-key references, metadata namespace isolation, deterministic snapshots, and unregister/clear lifecycle.

### GTA Connected server API smoke resource

The resource is in:

    entity_core/tests/registry_smoke_resource/

Copy that folder into the server's resources directory, then start the resource named registry_smoke_resource from the server console. It exercises the exported native functions with synthetic IDs only; it does not create or modify GTA entities. A successful run ends with:

    [EntityCore Registry Test] All registry API checks passed.

The expanded resource also verifies server-side `generate_key()` UUIDv4 generation, UUID keys, generation values, primary-key lookup/removal, and owner-key assignment. The resource must run against the newly built EntityCore DLL. Stop the server before replacing the DLL, then restart the server and start the smoke resource.

## Build

Requires CMake 3.20+ and a C++17 compiler. The project rejects non-64-bit builds.

Windows x64 (Visual Studio):

    cmake -S entity_core -B entity_core/build/windows-x64 -A x64
    cmake --build entity_core/build/windows-x64 --config Release
    ctest --test-dir entity_core/build/windows-x64 -C Release --output-on-failure

Linux x64:

    cmake -S entity_core -B entity_core/build/linux-x64 -DCMAKE_BUILD_TYPE=Release
    cmake --build entity_core/build/linux-x64 --config Release
    ctest --test-dir entity_core/build/linux-x64 --output-on-failure

Install places the resulting module in a modules directory relative to the chosen install prefix. The server's exact module src path must be checked against the target server package before publishing installation instructions.

## SDK

The GalacticC SDK headers are vendored under sdk/ from the official gtaconnected/gtac-module-sdk repository. The vendored upstream headers need explicit standard-library includes on current MSVC/GCC toolchains (stddef.h for size_t, and stdint.h plus cstring for UUID types/comparison). The helper header also has two local integration corrections: its module context pointer is declared extern so all translation units share the same module context, with the single definition in src/main.cpp; and failed module registration clears that pointer to avoid leaving a dangling global. API callbacks must name their raw native-state parameter pState because the upstream SDK_ENDTRY macro refers to that identifier.

The SDK license is retained at sdk/LICENSE.

## Vehicle condition framework

Vehicle condition records are separate from transient GTA Connected entity records. A resource supplies a persistent `vehicle_key`; it is not the runtime element ID or EntityCore `entity_key`. This keeps condition data available in the module while a live GTA element is temporarily absent. The module is in-memory: the owning resource must persist and rehydrate these records across module/server restarts.

Server API:
- `create_vehicle_condition(vehicle_key, owner_key, model)` creates an active record with default health and component-damage counters.
- `set_vehicle_condition_value(vehicle_key, field, value)` updates one validated numeric measurement.
- `get_vehicle_condition(vehicle_key)` returns the record or null.
- `begin_vehicle_condition_restore(vehicle_key)` atomically locks condition updates and returns a snapshot of the active record, including its health/component values and a monotonically increasing `restore_revision`. It returns null when the key is missing, the record is total loss, or another restore is already pending.
- `complete_vehicle_condition_restore(vehicle_key, restore_revision, succeeded)` completes or releases the matching restore attempt. A stale revision or non-pending record is rejected. The owning resource should call this after client-side native application has been read back and verified, passing false on failure/timeout so another attempt can begin.
- `get_vehicle_condition(vehicle_key)` also exposes `restore_pending` and `last_restore_succeeded`.
- While a restore is pending, `set_vehicle_condition_value` rejects writes. This prevents periodic client snapshots from overwriting the authoritative stored condition between recall and client-side application. The resource remains responsible for transport, bounded retries/timeouts, sender/owner/syncer validation, and reading back GTA IV native values; EntityCore never invokes client natives itself.
- `set_vehicle_condition_status(vehicle_key, "active" | "total_loss")` marks lifecycle state. `total_loss` is terminal; the record cannot be reactivated or modified afterward.

Allowed fields: `engine_health`, `body_health`, `tank_health`, `dent_score`, `damaged_doors`, `damaged_panels`, `damaged_windows`, `damaged_tyres`. Engine/tank health accept -4000–1000 to preserve GTA IV negative-health states; body health and dent score are limited to 0–1000; component counts are integer values 0–32. This is storage and validation, not a claim that every measurement is currently readable or restorable through GTA IV natives. Resources must sample only verified game APIs and persist the records themselves.

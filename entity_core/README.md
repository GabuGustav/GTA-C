# EntityCore (working name)

A reusable GTA Connected server native module for entity registration, metadata, state management, and synchronization logic.

**Current status:** the bootstrap has been loaded successfully by the user's GTA Connected server. The first entity-registry implementation and two test layers are present in source. M2 is not verified until the user builds the DLL, runs CTest, and runs the server resource smoke test.

## Bootstrap API

- module.entitycore.version()
- module.entitycore.api_version()
- module.entitycore.ready()

## Entity registry API

All entity identities are signed 32-bit integer IDs supplied by the server resource. The module stores identity and metadata; it does not dereference GTA Connected elements or enumerate the server world itself.

- register_entity(id, profile, owner_resource)
  - Explicitly registers a resource-created entity.
  - Returns "registered", "already_registered", or "invalid_input".
  - Duplicate explicit registration does not overwrite the original record.
- discover_entity(id, profile)
  - Adds or refreshes a record discovered by a server resource's documented element enumeration.
  - Returns "registered", "updated", "unchanged", "protected_by_explicit_registration", or "invalid_input".
  - Discovery never overwrites an explicitly registered record.
- unregister_entity(id) returns a boolean.
- has_entity(id) returns a boolean.
- get_entity(id) returns an entity dictionary or null.
- list_entities() returns entity dictionaries ordered by ID.
- entity_count() returns the current record count.
- set_metadata(id, resource_namespace, key, value) returns a boolean.
- get_metadata(id, resource_namespace, key) returns a string or null.
- remove_metadata(id, resource_namespace, key) returns a boolean.

Entity dictionaries contain id, profile, owner_resource, registration_source, and a nested metadata dictionary. Metadata is isolated by resource namespace so independent resources do not overwrite each other's keys.

Input limits: profile names up to 64 bytes; resource/metadata namespaces and keys up to 128 bytes; metadata values up to 2048 bytes. Empty profiles, resource names, namespaces, and keys are rejected. Entity ID zero is not specially reserved by the registry. IDs are currently accepted as signed 32-bit integer values; this range still needs confirmation against the target server's element IDs.

The module cannot infer which resource made a native-module call. The server resource must enforce resource-specific authorization before calling unregister or metadata functions. Discovery and destruction scanning also remain the responsibility of the server resource.

## Tests

### Native registry unit test

CMake builds entity_core_registry_tests when BUILD_TESTING is enabled (enabled by default through CTest). Run:

    ctest --test-dir entity_core/build/windows-x64 -C Release --output-on-failure

The test covers explicit registration, duplicate handling, discovery updates, protection of explicit records, metadata namespace isolation, deterministic snapshots, and unregister/clear lifecycle.

### GTA Connected server API smoke resource

The resource is in:

    entity_core/tests/registry_smoke_resource/

Copy that folder into the server's resources directory, then start the resource named entity_core_registry_smoke from the server console. It exercises the exported native functions with synthetic IDs only; it does not create or modify GTA entities. A successful run ends with:

    [EntityCore Registry Test] All registry API checks passed.

The resource must run against the newly built EntityCore DLL. Stop the server before replacing the DLL, then restart the server and start the smoke resource.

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

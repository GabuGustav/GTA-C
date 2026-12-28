# Reusable Entity Module — Architecture and Implementation Plan

Status: M1 and M2 verified by the user on GTA Connected 1.7.3. M3 entity-key/owner-key foundation is implemented; Windows x64 and Linux x64 builds plus CTest passed in GitHub Actions. ELS-test now contains an account-free client/server file-persistence probe on the `resources` branch; in-game reconnect/restart verification is pending.
Working branch: `feature/reusable-entity-module`
Base branch: `modules`

## 1. Purpose

Build a reusable GTA Connected **server native module** that provides shared entity-state and synchronization functionality to independent resources.

The module must not depend on CustomSync, Liberty Network, ELS-test, or any particular gamemode. Resources consume the module's public API independently.

The final product/module name and namespace are intentionally not frozen yet.

## 2. Runtime boundary

GTA Connected modules are server-side only. The server does not distribute or load modules on clients. The module's functions are exposed to server scripts through `module.<namespace>.<function>()`.

Therefore the architecture has three cooperating layers:

1. **Client resource script**
   - Reads local player/ped/vehicle state using verified client-side GTAC functions and GTA IV natives.
   - Applies authoritative state received from the server using verified client-side APIs.
   - Sends samples and input/action reports through resource network events.
2. **Server resource script**
   - Owns network transport and client communication.
   - Discovers/enumerates GTAC entities using verified server scripting APIs.
   - Applies resource-specific rules and permissions.
   - Feeds samples and entity lifecycle information into the module.
   - Sends module-approved updates to relevant clients.
3. **Native module**
   - Owns reusable entity records, metadata, profiles, state definitions, state transitions, validation, authority policy, snapshot processing, interest calculations, and synchronization decisions.
   - Exposes script-callable functions and query APIs.
   - Does not own the client/server network transport.

The module cannot directly inspect a remote client's live locomotion, aim, or weapon action. Such information must arrive from the client through the server resource. The module processes and validates the supplied information.

## 3. SDK constraints discovered

The official GalacticC SDK exposes module registration and scripting integration (namespaces, functions, properties, classes, and argument values).

The inspected SDK interface headers expose module/scripting/argument interfaces, but no documented GTA entity enumeration API or recurring module tick callback. Consequently:

- Do not assume the module can independently enumerate live peds or vehicles.
- Do not assume the module receives automatic per-frame callbacks.
- The server resource should drive discovery and periodic processing by calling module APIs on its own verified timer/event schedule.
- If later SDK inspection reveals supported host callbacks or entity interfaces, document and test them before adopting them.

## 4. Entity lifecycle and discovery

Support two registration paths:

### Explicit registration
A resource that creates an entity calls the module to register it, supplying the entity's stable server-side identity, entity profile, owner/authority context, and resource metadata.

### Script-driven discovery
A server resource periodically enumerates entities through documented GTAC server APIs and submits newly discovered or changed entities to the module. The documented `getElementsByType(int elementType)` function is available on both server and client. For GTA IV, the documented element constants include `ELEMENT_PED = 30` and `ELEMENT_VEHICLE = 142`; `ELEMENT_PED` is the base ped type, so player peds are part of the ped hierarchy. The target 1.7.3 runtime behavior and whether ambient traffic peds/vehicles are represented in the server element collection still require in-game verification. This is the intended route for ambient traffic, pedestrians, and vehicles created outside a specific resource. Do not rely on `getPeds()` as a server API: its dedicated function page labels it client-only.

The module maintains the registry and deduplicates registrations. Use the documented server/client `element.id` as the runtime lookup candidate: it is a read-only `int` shared across element types, and the wiki states IDs are not recycled. Never use a raw C++ pointer as entity identity. The registry accepts signed 32-bit IDs to match the documented property type. The runtime ID is only a lookup handle. Each live registration receives a UUIDv4 EntityCore primary key (`entity_key`) and a per-runtime-ID generation counter. `(runtime_id, generation)` distinguishes lifetimes if an ID is reused, while `entity_key` is the opaque key resources can persist and reference. Unregistering removes the active record but retains that runtime ID's generation counter until module unload. A new registration of the same runtime ID gets a higher generation and a new UUID. EntityCore does not increment or allocate GTA Connected element IDs. Before integrating discovery, verify IDs remain consistent between server and streamed client representations in the target runtime; also account for resource ownership, dimension, and destruction. The GTA Connected Native Multiplayer documentation says `element.id` is unavailable in native multiplayer mode. The target server has native multiplayer disabled, so the current GTA IV server path uses `element.id`.

## 5. State model

Built-in state categories are provided by the module. Resources may:

- Query existing categories, states, and transitions before defining anything.
- Add states/substates to an existing category.
- Define a new category/state/transition only when no suitable existing definition exists.
- Attach resource-owned metadata without changing the meaning of built-in states.

The state model distinguishes:
- **Discrete state transitions:** e.g. entering a crouch, aiming, firing, reloading, entering a vehicle, or changing a life/combat state.
- **Continuous snapshots:** e.g. position, rotation, velocity, and other changing numeric values.

A transition does not replace continuous snapshot updates.

State names are module-defined semantic identifiers, not claims that GTA IV has matching native enums.

## 6. Initial profiles and delivery order

Architecture should permit all planned entity profiles, but implementation and runtime verification proceed in this order:

1. **On-foot peds and players**
   - Locomotion: idle, walk, run/sprint, crouch and other verified/needed movement modes.
   - Combat: weapon/aim state, firing/action reports, and relevant combat transitions.
   - Position/rotation/velocity snapshots.
2. **Players in cars**
   - Vehicle movement and occupant relationship.
   - Passenger/driver shooting actions where supported.
3. Motorcycles.
4. Boats.
5. Helicopters.
6. Aircraft/addon aircraft profiles.

For combat, distinguish client-reported actions (aim/fire) from server-authoritative outcomes (hit/damage). Do not accept a client report as proof that damage occurred.

Traffic peds and vehicles are included in the entity model. Their discovery is driven by the server resource; interest management determines which clients need their updates.

## 7. Synchronization responsibilities

The module should contain the majority of reusable synchronization logic:

- Entity registry and lifecycle state.
- Profiles and capability metadata.
- State/category/transition registry.
- Transition validation.
- Authority and ownership policy.
- Snapshot validation and normalization.
- Sequence/freshness/replay checks.
- Interest calculations and recipient decisions.
- Update prioritization and snapshot selection.
- Diagnostics and capability reporting.

The resource retains:
- Network event registration and transport.
- Client-side sampling and state application.
- Resource-specific permissions and gameplay rules.
- Entity creation/destruction where owned by that resource.
- Scheduling calls into the module until a supported module callback is proven.

The module should report capabilities and support graceful fallback where an optional internal synchronization capability is unavailable. The public API should not silently claim a native feature is active when it is not.

## 8. Security and authority

- Server-side authority is the default.
- Authority may be delegated under explicit module policy.
- Entity assignment/metadata ownership and synchronization authority are separate concepts.
- Client samples are untrusted input.
- Validate entity existence/lifetime, sender identity, authority, sequence/freshness, value ranges, and allowed transitions.
- Resource-defined states must not bypass module validation or authority checks.

## 9. Public API design goals

The API should provide categories of operations rather than expose internal implementation details:

- Module/version/capability inspection.
- Entity registration, discovery update, lookup, and unregister.
- Stable EntityCore primary keys and runtime-ID generations.
- Server-side UUIDv4 key generation (`generate_key`) for persistent principal identifiers created by trusted server resources.
- Persistent principal owner-key references (`owner_key`) that can serve as a foreign key to a player/account table; they are deliberately independent of transient player-ped records.
- EntityCore does not own player authentication, installation-token storage, or general filesystem persistence. Those belong to a server resource or dedicated persistence layer.
- Entity profile and metadata operations.
- State category/state/transition lookup and registration.
- State transition request and validation.
- Snapshot submission, validation, and retrieval.
- Authority assignment/query/delegation.
- Interest/recipient calculation.
- Diagnostics and counters.

Exact function names, signatures, argument types, return contracts, namespace, and compatibility guarantees will be specified only after verifying the SDK's argument semantics and the GTAC server scripting environment. Avoid committing an unverified API surface prematurely.

### Account-free player identity and persistence boundary
The target RP server has no player accounts. A player's display name is mutable, while the GTAC `Client` handle and player-ped element are connection/session scoped. A candidate account-free identity is a server-side persistent `player_key` mapped to a client installation token. The token is only a recognition hint: it is client-controlled, can be copied/replayed/edited/deleted, and does not prove that the same human returned. IP address and display name are not substitutes for authentication.

GTA Connected's documented `saveTextFile`/`loadTextFile` functions are available on both client and server, and resource file paths are jailed to the calling resource. Server-only resource files are not accessible to clients through normal resource access. Therefore the server resource can persist a JSON mapping privately without adding a generic file-writing function to EntityCore. The client resource may persist an installation token in its own resource-local storage, but its exact on-disk location and survival across client/resource updates must be measured in the target runtime. The module remains an in-memory entity registry and accepts persistent keys from trusted server-side resource logic; it exposes UUID generation but must not expose arbitrary filesystem access. ELS-test uses the generated UUID as `player_key`, persists the installation-token-to-player-key mapping in server JSON, then associates the live player-ped EntityCore record with that principal through `set_entity_owner`.

ELS-test has a diagnostic probe that writes/reads a client-side token, sends it to the server, and maps it to a server-generated `rp-player-XXXXXX` key stored in a server-side JSON file. This is deliberately a persistence/transport experiment, not production authentication. Runtime verification must include reconnect, client restart, resource restart, and server restart. A copied token should be tested to demonstrate that it clones the same installation identity; the system must not describe this as secure human identity.

## 10. Build and release targets

- Server module only; no client module.
- 64-bit architecture only.
- Windows server build: `.dll`.
- Linux server build: `.so`.
- CMake build system.
- Windows x64 is the first build target.
- Linux x64 is a separate build target, using WSL/toolchain validation before release.
- Initial runtime target: GTA Connected server 1.7.3.
- Initial game target: base GTA IV, then TLAD, then TBOGT.

The existing auth module is a useful in-repository reference for GalacticC registration and CMake structure, but it is not a synchronization implementation and its Windows-specific dependencies/build flags must not be copied blindly.

## 11. Installation

The official GTA Connected module documentation states that modules are placed in the server's module directory and declared under the `<modules>` section of `server.xml`. The `<module>` element uses a `src` attribute for the module directory path. The exact path/name convention will be verified against the 1.7.3 server package before writing final installation instructions.

Release artifacts will be provided separately for Windows x64 and Linux x64. The release will include installation instructions, required runtime dependencies, supported server version, API version, and a minimal resource-side smoke test.

## 12. Milestones and acceptance gates

### M0 — SDK and host contract
- Verify the current official SDK headers and helper implementation.
- Compare the SDK bundled in the repository with the official SDK.
- Verify module loading declaration/path against the user's 1.7.3 server package.
- Verify server-side script namespace and argument/return behavior.
- Establish x64 Windows and Linux toolchains.

### M1 — Minimal module skeleton (verified by user)
- Register and unregister cleanly.
- Expose namespace and version/capability functions.
- Build Windows x64.
- Load on the user's GTA Connected server and call functions from a test resource.
- User-provided server log confirms module registration, version 0.1.0-dev, API version 1, and successful resource startup.

### M2 — Entity registry (verified by user)
- Register/unregister synthetic entity identities.
- Distinguish resource-owned registration from discovery-owned records.
- Prevent discovery from overwriting explicit registrations.
- Query records and deterministic snapshots.
- Attach namespaced resource metadata.
- Unit-test lifecycle, duplicate registration, discovery updates, invalid input, and metadata isolation.
- Build and run tests on Windows x64.
- Run the included GTA Connected server resource smoke test against the new DLL using synthetic IDs.
- User-provided server logs also confirm ELS-test used real GTA Connected vehicle IDs, registered them, and removed their records on `OnElementDestroy`; M2 is complete.

### M3 — Identity foundation and on-foot state processing
- Add UUIDv4 EntityCore primary keys, per-runtime-ID generation counters, primary-key lookup/removal, persistent owner-key references, and server-side UUID generation for principal records.
- Keep owner_key as a persistent principal foreign key, separate from the transient player-ped entity record. Resource/authentication/database layers validate that principal.
- Verify re-registering a removed runtime ID creates a new entity_key and increments generation.
- Verify owner_key survives player-ped/entity removal and rejects malformed/self references.
- Windows x64 and Linux x64 builds plus CTest passed in GitHub Actions run #30 (commit `3f8abb7`).
- Run the expanded GTA Connected server smoke resource against the rebuilt module; this runtime check is still pending.
- Implement sample ingestion and validation.
- Implement locomotion and combat state representation.
- Implement snapshots and state transition separation.
- Verify the server resource can submit and retrieve test data.

### M4 — Authority, interest, and traffic
- Implement server-authoritative policies, delegation, recipient decisions, and diagnostics.
- Integrate script-driven discovery for ambient peds/vehicles.
- Verify traffic entity lifecycle and nearby-recipient selection.

### M5+ — Vehicle profiles
- Cars, motorcycles, boats, helicopters, then addon aircraft.

### Release gate
No release is considered complete until Windows x64 and Linux x64 builds are produced, load-tested on their corresponding 1.7.3 server platforms, and the public API smoke tests pass. Base GTA IV is verified before TLAD and TBOGT compatibility work.

## 13. Open verification items

- Exact server 1.7.3 module `src` path convention and XML shape.
- Current SDK ABI/version compatibility with server 1.7.3.
- Exact script argument types, object/array marshalling, and callback error behavior.
- Runtime confirmation that server/client element IDs identify the same streamed entity on GTA IV server/client 1.7.3, plus lifecycle handling on destruction.
- Define how resources restore externally persisted entity keys after a server/module restart. Generated UUIDs are stable for the record lifetime but are not automatically reattached to a rediscovered entity. Persistent player identity must remain separate from transient player-ped identity.
- Run the ELS-test identity storage probe on GTA Connected 1.7.3 and record whether the client-side resource file survives reconnect, client restart, and resource update; confirm the server-side JSON survives resource and server restart.
- Inspect the actual GTA Connected client storage facility the user has observed, if distinct from resource file functions, and document its exact API and persistence semantics before using it.
- Runtime behavior of server-side `getElementsByType(ELEMENT_PED)` and `getElementsByType(ELEMENT_VEHICLE)` on GTA IV server 1.7.3, especially coverage of ambient traffic peds/vehicles.
- Exact client APIs/natives for sampling and applying each on-foot locomotion/combat state.
- Whether any supported server callback can replace resource-driven scheduling.
- Cross-platform SDK/compiler/runtime dependencies and Linux ABI.
- Final module product name and namespace.

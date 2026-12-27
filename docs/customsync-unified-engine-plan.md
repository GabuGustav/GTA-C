# CustomSync Unified Synchronization Engine

**Status:** Architecture and investigation baseline — not implemented  
**Branch:** `feature/customsync-unified-engine`  
**Parent:** `feature/customsync-revival`  
**Scope:** GTA Connected server module + CustomSync server/client resource  
**Rule:** This document defines the intended architecture. It does not claim that any unverified GTA Connected API, event, property, native, or module capability exists.

## 1. Decision

Build one unified synchronization platform composed of:

1. A server-side native module that owns the generic synchronization engine and authoritative state machine.
2. The CustomSync resource, which provides the stable resource-facing API, server/client transport adapter, GTA Connected entity integration, and remote presentation.
3. Resource extensions that register profiles and state definitions through the CustomSync API without creating another engine.

The state machine is a first-class part of the shared resource API. Resources must be able to register state profiles, query current state, request valid transitions, and subscribe to state-change notifications without initializing or owning a second engine.

All proposed names in this document are design names. They are not claims that the functions already exist in GTA Connected.

## 2. Verified platform constraints

### 2.1 Native modules

The GTA Connected Modules documentation says modules extend the server and expose their registered namespaces/functions to scripts as `module.<namespace>.<function>()`. It also states that modules cannot be used on the client and that the server does not distribute or load them onto clients.

The repository's `modules/auth_module` provides a concrete local implementation example:
- Its entry point exports `RegisterModule` and `UnregisterModule`.
- It registers a module namespace named `lnauth`.
- Its SDK registration code exposes functions through the module namespace.
- Liberty Network's server-side `Auth/Native.js` detects and calls `module.lnauth.*`.

**Consequence:** the synchronization engine can be native and authoritative on the server, but client sampling and remote entity presentation must remain in ordinary client resource scripts. There will not be a CustomSync client DLL/module.

### 2.2 Resource API

GTA Connected documents:
- `exportFunction(name, function)` to expose resource functions.
- `findResourceByName(name).exports.functionName(...)` and `resource.getExport(name)` to call them from another resource.
- Only simple types are guaranteed across resource boundaries. Compound values are discouraged because they may crash or behave unpredictably across language/runtime boundaries. JSON serialization is the documented workaround.

**Consequence:** CustomSync will expose a versioned server resource API. Structured arguments/results crossing resource boundaries will use JSON strings (or another explicitly verified safe representation), not arbitrary object graphs.

### 2.3 Local events

GTA Connected documents `addEvent`, `addEventHandler`, and `triggerEvent`. `triggerEvent` is local to the same endpoint (server or client), while `triggerNetworkEvent` is for client/server communication.

**Consequence:** the planned resource subscription mechanism is a namespaced server-local event stream emitted by CustomSync after the native engine reports committed changes. Cross-resource event visibility and payload handling must be confirmed with a minimal runtime test before being treated as an acceptance fact.

### 2.4 Existing resource state

The previous CustomSync resource contains:
- Client sampling and snapshot submission.
- Server snapshot relay, validation, interest selection, and vehicle ownership.
- Client interpolation, extrapolation, and diagnostics.

It is useful as an investigation/reference baseline, not as a trusted implementation. Its current validation updates the player registry before validation, trusts client wall-clock timestamps for age checks, and has no robust sequence/replay enforcement. Its ownership and network payload assumptions also require revalidation. Do not transplant these behaviours without redesign.

## 3. System boundary

### 3.1 Native synchronization module

Proposed module namespace: `module.customsync`.

Owns generic, game-agnostic synchronization logic:
- Entity identity registry and lifecycle metadata.
- Entity profile registry.
- Hierarchical/orthogonal state-machine definitions and runtime instances.
- Transition validation, guards, transition sequencing, and state versions.
- Snapshot schema validation and sequence ordering.
- Authoritative accepted-state storage.
- Application-level ownership records and ownership epochs.
- Interest/relevance policy calculations from supplied positions/metadata.
- Update priority classification and replication decisions.
- Bounded state history and diagnostics counters.
- JSON request/result serialization at the module boundary.

The native module must not assume it can call GTA Connected entity methods, access resource JavaScript heaps, or send network events. No such capability is established by the current module SDK evidence.

### 3.2 CustomSync server resource

Owns GTA Connected integration and transport:
- Detect module availability/version at resource start.
- Expose stable functions to other server resources with `exportFunction`.
- Convert resource API arguments to validated module calls.
- Maintain the mapping between application entity IDs and GTA Connected element handles.
- Observe server-side element/player information only through verified GTA Connected APIs.
- Receive client network messages and bind sender identity from the network handler, never from a client-supplied sender field.
- Pass normalized messages into the native engine.
- Distribute accepted snapshots and state transitions to relevant clients.
- Dispatch local resource events for subscribers.
- Coordinate application ownership with GTA Connected's built-in syncer; do not blindly override native sync ownership.
- Handle player/entity lifecycle and recover state after resource/module restarts.

### 3.3 CustomSync client resource

Owns client-only game interaction:
- Sample local player and locally controlled entity state using verified client APIs.
- Submit sequenced updates to the server.
- Receive accepted state and discrete transitions.
- Maintain bounded interpolation buffers.
- Perform short, bounded extrapolation when required.
- Present remote players and vehicles.
- Apply state-dependent presentation/animation only where verified APIs support it.
- Report diagnostics with bounded/rate-limited telemetry.

### 3.4 Other resources

Resources such as Liberty Network and ELS-test own their domain logic:
- Role/job permissions.
- Vehicle catalogue and spawning.
- Registration, ownership assignment, equipment, sirens, and career rules.
- Mission/activity-specific states.

They use CustomSync's shared API to register profiles, register/unregister entities, request state transitions, query state, configure replication metadata, and subscribe to notifications. They do not initialize the native module independently.

## 4. Logical architecture

```text
Liberty Network / ELS-test / Future Resources
                  |
          CustomSync Resource API
          |                 |
   Direct requests     Local event subscriptions
          |
    Server Adapter / Transport
          |
    module.customsync.*
          |
  Unified Native Synchronization Engine
  |        |        |        |          |
 Entity  State   Snapshot  Ownership  Interest
 Registry Engine  Processor Manager   Manager
          |
   Accepted state + decisions
          |
  CustomSync Server Transport Adapter
          |
    Connected Clients
          |
  Sampling / Interpolation / Presentation
```

The native engine is the single authoritative state store. The resource API is the supported integration surface. Direct access to internal module data is prohibited.

## 5. Entity model

Every registered entity receives a stable application identity independent of a local GTA element handle.

Proposed record fields:

| Field | Meaning |
|---|---|
| `entityId` | Stable application ID assigned by the server/resource |
| `generation` | Incremented when an ID is reused or entity is recreated |
| `entityType` | player, vehicle, object, or registered extension type |
| `profileId` | Registered synchronization profile |
| `createdBy` | Resource that created/registered the entity |
| `assignedTo` | Optional gameplay assignment (e.g. officer assigned to vehicle) |
| `syncOwner` | Current application-level update authority |
| `ownershipEpoch` | Incremented on each authority transfer |
| `lifecycle` | pending, active, suspended, despawning, removed |
| `stateVersion` | Version of discrete state |
| `lastAcceptedSequence` | Last accepted sequence for each update stream |
| `lastAcceptedAt` | Server receive/accept time |

A GTAC element handle is held by the CustomSync server adapter, not serialized as the application's stable network identity.

**Assignment and synchronization authority are separate.** A police officer can be assigned a vehicle without automatically being allowed to submit authoritative vehicle movement.

## 6. State machine

### 6.1 Hierarchical state model

The engine supports hierarchical state definitions and independent state layers. A single flat enum is insufficient because states can coexist.

Built-in player profile (initial proposal):

- **Movement mode:** on foot, in vehicle, falling, parachuting, swimming.
- **Posture/locomotion:** standing, walking, running, sprinting, crouching.
- **Combat:** idle, aiming, firing, reloading, melee.
- **Life:** alive, injured, incapacitated, dead.
- **Action/task:** none, entering vehicle, exiting vehicle, interacting, performing task.
- **Communication:** silent, chatting, radio transmitting, radio receiving.

These are CustomSync's internal semantic states, not asserted GTA IV native enums or guaranteed animation states. Actual detection and presentation must be mapped to verified runtime capabilities.

Vehicle profiles may define independent layers:
- Movement/physics.
- Engine condition.
- Damage/condition.
- Occupancy.
- Vehicle-specific extensions (e.g. emergency equipment).

Aircraft profiles may add flight phases. Boats may add water/motion states. Profiles define which layers exist; entities do not pay for irrelevant layers.

### 6.2 Transitions

A transition definition contains:
- Source state or allowed source set.
- Target state.
- Optional guard/predicate.
- Authority requirement.
- Priority.
- Whether it is critical and must be delivered immediately.
- State version/transition sequence.
- Optional metadata payload.
- Recovery/timeout policy.

The engine rejects unknown states, invalid transitions, stale versions, unauthorized requests, and transitions that violate profile guards.

Transitions are discrete. Continuous values such as position, velocity, rotation, angular velocity, and other profile-defined continuous channels remain periodic snapshots.

### 6.3 Resource-defined extensions

Built-in profiles provide common functionality. Resources may register namespaced extension profiles/layers and valid transitions.

Extension rules:
- Namespaced identifiers (e.g. `liberty.police.duty`, `els.siren.mode`).
- Registration is versioned and validated.
- A resource may not silently redefine another resource's namespace.
- Resource unload/restart must have explicit extension/entity cleanup behaviour.
- Unknown extension state must not break built-in state processing.
- The module stores state values; the owning resource interprets gameplay meaning.

Example: Liberty Network registers duty/radio layers; ELS-test registers emergency-light and siren layers. CustomSync only validates and replicates those state definitions.

## 7. Synchronization streams

| Stream | Examples | Policy |
|---|---|---|
| Continuous snapshots | Position, velocity, rotation, heading, angular velocity | Periodic, sequenced, replaceable |
| Discrete transitions | Enter/exit vehicle, death, parachute deployment, siren stage | Event-driven, versioned, recoverable |
| Authoritative outcomes | Damage, confirmed hit, ownership grant/revoke, spawn/despawn | Server validated, critical |
| Resource metadata | Duty, assigned vehicle, activity context | Direct API updates + local notifications |
| Diagnostics | Timing, sequence gaps, correction magnitude | Opt-in/rate-limited |

A discrete event should not be lost merely because a newer movement snapshot arrived. A movement snapshot should not be blocked behind an unbounded backlog of obsolete movement snapshots.

The actual delivery characteristics and size/rate limits of GTA Connected network events must be tested before final transport selection. Do not assume an event named “Unreliable” has unreliable semantics without verification.

## 8. Authority and ownership

Use server-controlled authority with delegated client updates where appropriate.

- The server owns lifecycle, registration, permissions, transition validation, and accepted state.
- A client may be granted authority to submit a particular continuous update stream.
- Client authority is scoped to an entity, stream, and ownership epoch.
- Every accepted update is checked against the current owner and epoch.
- Old owners cannot submit after an epoch change.
- Ownership handoff has preparation, acknowledgement/timeout, commit, and recovery phases.
- Server-owned entities (including many AI/mission entities) need not be delegated to clients.

GTA Connected exposes a built-in element syncer mechanism. Its documented guidance warns that assigning a vehicle syncer to someone other than its driver can make driving very laggy. The application-level ownership system must first observe native syncer behaviour and must not blindly call native syncer reassignment.

## 9. Interest management and priorities

The engine computes relevance from server-supplied positions and metadata; the resource adapter resolves recipients to actual client handles.

Relevance inputs may include:
- Distance and dimension/interior.
- Streaming status.
- Same vehicle/occupancy.
- Same mission/activity.
- Recent interaction/combat.
- Explicit resource subscription.

Use hysteresis to avoid rapid interest churn. Critical lifecycle/authority events may bypass ordinary distance filtering when required for consistency.

Priorities:
1. Critical: ownership, lifecycle, confirmed damage/death, occupancy resolution.
2. High: combat actions, falling/parachuting, abrupt movement-mode changes.
3. Normal: player/vehicle movement.
4. Low: cosmetic/resource-specific state.

Priorities are scheduling policy, not a promise of transport-level QoS. GTA Connected transport behaviour still governs actual delivery.

## 10. Shared Resource API

The API has two layers.

### 10.1 Native module interface

Proposed namespace: `module.customsync`.

Candidate operations (names/signatures subject to SDK and implementation review):
- `version()`
- `initialize(configJson)`
- `registerProfile(profileJson)`
- `unregisterProfile(profileId, ownerResource)`
- `registerEntity(entityJson)`
- `removeEntity(entityId, generation)`
- `submitSnapshot(snapshotJson)`
- `requestTransition(transitionJson)`
- `getEntityState(entityId)`
- `setEntityMetadata(metadataJson)`
- `setOwnership(ownershipJson)`
- `getDiagnostics()`
- `drainChanges(maxItems)`

The native interface should prefer a small number of versioned JSON request/result functions over a huge fragile set of C++ signatures. Inputs must have strict size limits, schema versions, validation, and clear error results. The module stores authoritative state in its own process memory.

The module must not expose internal pointers, raw C++ objects, or references to its internal containers.

### 10.2 CustomSync resource API

Proposed exported server functions:

| Function family | Purpose |
|---|---|
| `cs_getApiVersion` | API compatibility handshake |
| `cs_registerProfile` / `cs_unregisterProfile` | Register resource-owned state profiles |
| `cs_registerEntity` / `cs_unregisterEntity` | Entity lifecycle |
| `cs_submitState` | Submit a resource-authorized state/snapshot update |
| `cs_requestTransition` | Request a validated state transition |
| `cs_getState` | Query current accepted state |
| `cs_setMetadata` | Update gameplay/resource metadata |
| `cs_requestOwnership` | Request a scoped ownership change |
| `cs_getDiagnostics` | Query subsystem diagnostics |

These are proposed resource exports, not current repo functions. Exact naming and signatures will be finalized in the API contract before implementation.

All public calls must:
- Verify the caller/resource identity where the runtime permits.
- Validate API and schema versions.
- Validate ownership/permissions.
- Return a consistent result envelope (`ok`, `code`, `data`).
- Avoid leaking native exceptions to calling resources.
- Be idempotent where practical.
- Avoid exposing mutable internal state.

### 10.3 Subscription and notifications

Resources should subscribe to state changes without polling every entity continuously.

Proposed event families:
- `CustomSync:EntityRegistered`
- `CustomSync:EntityRemoved`
- `CustomSync:StateChanged`
- `CustomSync:OwnershipChanged`
- `CustomSync:SnapshotAccepted` (likely opt-in due volume)
- `CustomSync:EngineStatus`

The server resource will emit local events only after the native engine commits a change. Subscription/event visibility across resources must be verified with a small two-resource test. If the event system is not suitable, use an explicit bounded notification queue exposed by the resource API. Do not pass arbitrary callback objects across resource boundaries as the default design.

## 11. Resource integration example: police vehicle

1. Liberty Network checks the officer's role and vehicle permissions.
2. Liberty Network asks ELS-test to spawn an approved vehicle.
3. ELS-test creates the vehicle using its existing supported spawn path and returns a stable server-side/application identity.
4. Liberty Network assigns officer, plate, registration, and job metadata.
5. Liberty Network calls CustomSync to register the entity with the correct profile and metadata.
6. CustomSync records the entity, profile, lifecycle, and authority policy.
7. The server adapter observes/coordinates the GTA Connected element and its native syncer relationship.
8. Client updates are accepted only from the authorized owner/stream and current ownership epoch.
9. CustomSync distributes snapshots and discrete state changes to relevant clients.
10. On despawn/resource shutdown, the owning resource unregisters the entity; CustomSync removes its registry/history/subscriptions safely.

ELS-test remains responsible for spawning. Liberty Network remains responsible for police gameplay. CustomSync remains responsible for synchronization.

## 12. Security and correctness requirements

Every inbound update must be associated with the actual sending client supplied by the network handler. Never trust a client-supplied sender identity.

Required checks:
- Schema and message-size limits.
- Entity exists and generation matches.
- Sender is authorized for the entity and stream.
- Ownership epoch matches.
- Sequence is strictly newer for that stream.
- Claimed sample time is plausible; server receive time is recorded separately.
- Position/velocity/rotation values are finite and within configured bounds.
- State transition is valid for the entity's registered profile.
- Rate limits and per-client abuse counters.
- Bounded histories and queues.
- Safe cleanup on disconnect, despawn, resource stop, and module restart.

Client wall-clock time is not authoritative. Use server receive time plus sequence ordering until a tested clock-offset model exists.

## 13. Diagnostics

Expose:
- Module loaded/version/health.
- Registered profiles/entities by type.
- State transitions accepted/rejected by reason.
- Snapshot accepted/rejected by reason.
- Sequence gaps, duplicates, and stale updates.
- Ownership requests, grants, revocations, timeouts, and epoch conflicts.
- Interest set size and recipient counts.
- Snapshot age, interpolation depth, extrapolation duration.
- Correction magnitudes and hard-resync counts.
- Per-stage processing time and bounded queue depth.
- Resource API calls and errors (without logging sensitive payloads).

Diagnostics must be rate-limited and must not overload the transport being measured.

## 14. Implementation phases and gates

### Phase 0 — Repository/platform investigation (current)
- Inspect existing CustomSync and module projects.
- Verify the native module SDK entry points and argument conversion.
- Verify module loading/name/version and failure behaviour in the target server build.
- Verify resource export invocation and local event subscription across two resources.
- Verify safe JSON payload limits and supported argument types.
- Record current GTAC server/client/network versions and native sync settings.
- Preserve the existing compatibility test gates for GTA IV, TLAD, and TBOGT.

**Exit:** an evidence-backed module/resource bridge design and a minimal test plan.

### Phase 1 — API and protocol specification
- Finalize entity identity/generation model.
- Finalize profile schema and independent state-layer schema.
- Finalize transition/guard/version semantics.
- Finalize snapshot stream schemas and sequence rules.
- Finalize native module JSON contract and CustomSync resource exports.
- Finalize local event/notification contract.
- Define restart and cleanup semantics.

**Exit:** reviewable API/protocol docs with no unresolved structural assumptions.

### Phase 2 — Native module skeleton and tests
- Build a minimal server module using the verified SDK pattern.
- Expose only version/health and a test function first.
- Confirm load/unload and script invocation.
- Add in-memory entity/profile/state primitives with unit tests.
- Add JSON parsing/serialization and strict input bounds.

**Exit:** module loads in target server and passes native self-tests.

### Phase 3 — State engine and resource bridge
- Implement profile registration and validation.
- Implement hierarchical/orthogonal state layers.
- Implement guarded transitions and state versions.
- Implement resource exports and local notifications.
- Add a test resource that registers a sample profile/entity.

**Exit:** two independent resources can register/query/request transitions through one shared engine without duplicate initialization.

### Phase 4 — Snapshot and authority engine
- Implement per-stream sequence handling.
- Implement snapshot validation and accepted-state storage.
- Implement ownership epochs and handoff state machine.
- Implement bounded history and diagnostics.
- Integrate server adapter with actual GTAC entity observations.

**Exit:** controlled test entities accept/reject updates correctly under spoofing, replay, stale data, and ownership changes.

### Phase 5 — Replication and client presentation
- Add server recipient selection and event distribution.
- Add client snapshot buffers and interpolation/extrapolation.
- Add state transition presentation.
- Coordinate with native GTAC entity syncer without competing ownership.

**Exit:** two-client player and vehicle tests pass in the first supported episode.

### Phase 6 — Extended systems
- Occupancy, combat, chat, tasks, parachuting, swimming, emergency equipment.
- Resource-specific profiles and subscriptions.
- Additional GTA IV episode coverage.
- Load, latency, packet-loss, and soak testing.

Do not implement all game behaviours at once. Each profile/layer needs an explicit capability and test matrix.

## 15. Open questions that must be tested

1. Does the target server build load the repository's current SDK-compatible module binary, and what exact directory/name/configuration is required?
2. Are module functions synchronous on the server script thread, and what are their execution/exception limits?
3. What JSON payload size and per-call cost are acceptable?
4. Does `triggerEvent` with a registered custom event reach handlers in other resources on the same server endpoint?
5. What reliable/ordered behaviour do the current network event functions actually provide under load?
6. Which GTAC entity properties/events are available server-side and client-side in GTA IV, TLAD, and TBOGT?
7. How does the built-in GTAC syncer behave for server-created vehicles and player-driven vehicles in the target server configuration?
8. What happens to module in-memory state on resource restart versus module/server restart?
9. Can the module SDK safely expose dictionary/array values to the current server JavaScript runtime, or should the first API remain JSON-string-only?
10. What exact client-side state/animation signals can be observed without relying on undocumented events/natives?

Until answered, the design uses conservative boundaries and does not assume a capability.

## 16. Non-goals

- Replacing GTA Connected's entire network stack.
- Claiming that a native module removes network latency.
- Making the native module directly control client game entities.
- Giving every resource its own synchronization engine.
- Treating gameplay assignment as update authority.
- Trusting client-reported damage, hits, or ownership as authoritative.
- Enabling every state/profile before the basic engine and transport are validated.

## 17. References

Repository:
- `modules/auth_module/src/main.cpp`
- `modules/auth_module/src/lnauth.cpp`
- `modules/auth_module/sdk/SDKHelper.h`
- `LIberty Network/Core/Server/Auth/Native.js`
- `LIberty Network/Core/Server/Auth/API.js`
- `CustomSync/`

GTA Connected:
- Modules: https://wiki.gtaconnected.com/Modules
- Scripting Interface: https://wiki.gtaconnected.com/ScriptingInterface
- exportFunction: https://wiki.gtaconnected.com/exportFunction
- resource.exports: https://wiki.gtaconnected.com/resource.exports
- resource.getExport: https://wiki.gtaconnected.com/resource.getExport
- addEvent: https://wiki.gtaconnected.com/addEvent
- addEventHandler: https://wiki.gtaconnected.com/addEventHandler
- triggerEvent: https://wiki.gtaconnected.com/triggerEvent
- Resources: https://wiki.gtaconnected.com/Resources

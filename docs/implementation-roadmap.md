# CustomSync-TBOGT Implementation Roadmap

**Status:** Planning only — no runtime implementation  
**Target episode:** The Ballad of Gay Tony  
**Working branch:** `docs/customsync-tbogt-sync-plan`

## 1. Scope and constraints

The first implementation target is TBOGT. The existing `CustomSync` resource remains unchanged and serves as a reference for prior experiments. Base GTA IV and TLAD are later compatibility targets, not initial acceptance requirements.

No second player is currently available for testing. Development must therefore distinguish:
- Tests possible with one client and a server.
- Deterministic tests using synthetic messages/state.
- Tests that require a second real client.
- Tests that require the separate TBOGT server where the crash was observed.

No simulated test may be reported as proof of real multiplayer correctness.

## 2. Phase gates

### Phase 0 — Research baseline and design approval

**Tasks**
- Review GTA Connected network events, server sync configuration, scripting interface, and synchronization examples.
- Audit the existing CustomSync resource and relevant prior experiments.
- Define architecture and protocol.
- Record known API contradictions and unknowns.
- Review the proposed documents before implementation.

**Acceptance**
- Architecture and protocol reviewed.
- Every assumed API is either sourced or marked unverified.
- No unresolved design decision is hidden inside implementation details.

**Tests:** Documentation and static review only.

### Phase 1 — TBOGT compatibility investigation

**Tasks**
- Record exact GTA Connected server/client versions and TBOGT episode configuration.
- Reproduce the server process closure with a controlled matrix:
  1. Server starts with no custom resources.
  2. Empty resource loaded.
  3. Empty resource with server script only.
  4. Empty resource with client script only.
  5. Minimal network handler and one round-trip event.
  6. Existing resource loaded individually.
- Capture full server log, process exit code, crash dump/event details, and resource stop sequence.
- Compare base GTA IV, TBOGT, and TLAD where available.
- Verify the exact event/property/native support required by the resource.

**Acceptance**
- A minimal resource can start and stop on TBOGT without closing the server, or a reproducible platform/runtime incompatibility is isolated.
- Server closure is not attributed to a script/native without evidence.
- Compatibility matrix records verified, unsupported, and unknown APIs.

**Tests possible alone:** Resource startup, script execution, local client/server event round trip, logging.  
**Requires external test access:** Joining the actual affected TBOGT server if the local environment cannot reproduce it.

**Gate:** Do not proceed to synchronization implementation until this phase passes or the blocker is explicitly understood.

### Phase 2 — Test harness and diagnostics foundation

**Tasks**
- Create deterministic test fixtures for message validation, sequence ordering, timestamps, and buffer behavior.
- Add simulated delay, jitter, duplication, reordering, and packet-loss scenarios at the application/test layer.
- Build diagnostics for snapshot age, sequence gaps, stale state, correction magnitude, and ownership transitions.
- Verify the cost of diagnostics and ensure logging cannot flood the transport.

**Acceptance**
- Tests prove stale/duplicate updates are rejected.
- Buffers remain bounded.
- Simulated loss does not produce indefinite extrapolation.
- Metrics distinguish sample age, receive age, and presentation delay.

**Tests possible alone:** All harness and unit-level scenarios.

### Phase 3 — Transport and session protocol

**Tasks**
- Implement handshake, session identity, protocol version negotiation, and capability negotiation.
- Verify actual GTA Connected event semantics and serialization limits.
- Implement message validation and sequence tracking.
- Add sender-side coalescing for replaceable state where appropriate.
- Implement baseline/resync requests and session restart behavior.

**Acceptance**
- One client can exchange messages with the server.
- Invalid and stale messages are rejected safely.
- A resource restart creates a clean session.
- No unverified assumption about unreliable delivery remains.

**Tests possible alone:** One-client round trips, synthetic malformed messages, sequence tests.  
**Requires multiple clients:** Cross-client relay behavior and contention under concurrent senders.

### Phase 4 — Player state synchronization

**Tasks**
- Implement local state sampling.
- Implement remote snapshot buffers and interpolation.
- Add bounded extrapolation and stale-state recovery.
- Investigate whether GTA Connected exposes a safe prediction/reconciliation mechanism for local movement.
- Implement prediction only if the input/state interface supports it; otherwise document and implement conservative correction.

**Acceptance**
- Remote player state never regresses to an older sequence.
- Buffer underruns recover without freezing indefinitely.
- Teleport/death/respawn clear obsolete history.
- Local control responsiveness does not depend on a network round trip.

**Tests possible alone:** Synthetic movement traces, local diagnostics, single-client state path.  
**Requires multiple clients:** Actual remote player movement and high-latency comparison.

### Phase 5 — Vehicle and occupancy synchronization

**Tasks**
- Audit GTA Connected's built-in `vehicle.syncer` / `vehicle.setSyncer` behavior before implementing custom ownership; preserve driver-as-syncer unless testing proves another model safe.
- Separate native element syncer authority from application-level message ownership epochs.
- Implement explicit custom ownership requests, grants, revocation, epochs, and timeout handling only where the native syncer model does not already provide the required behavior.
- Verify TBOGT occupancy polling using shared `vehicle.getOccupants()`, `ped.vehicle`, and `ped.isEnteringVehicle` APIs.
- Probe `ped.seat`, `ped.isExitingVehicle`, and client/server entry/exit callbacks independently; do not assume GTA IV compatibility where the docs do not specify it.
- Implement driver/passenger transition state machine using verified observations, with client events as hints rather than the sole source of truth.
- Implement vehicle snapshots and remote presentation.
- Handle vehicle spawn/despawn, destruction, owner disconnect, and handoff.
- Prevent multiple clients from applying authoritative physics to the same vehicle.

**Acceptance**
- Ownership cannot be held by two clients simultaneously.
- Stale owners cannot update after a handoff.
- Occupancy transitions converge to one server-confirmed state.
- Vehicle destruction and disconnect cleanup do not leave ghost state.

**Tests possible alone:** State machine, ownership protocol simulation, lifecycle fixtures.  
**Requires multiple clients:** Real driver handoff, passenger visibility, and vehicle physics consistency.

### Phase 6 — Combat synchronization

**Tasks**
- Investigate GTA IV `OnAddIVNetworkEvent` / `WEAPON_DAMAGE_EVENT` (type 3) under TBOGT custom sync before designing replacement hit detection.
- Determine the exact meaning and trust level of the native event payload; test whether it represents an attempted or already-decided damage event.
- Separate damage replication from server-side hit validation and lag compensation.
- Inventory TBOGT weapon, shooting, damage, raycast/collision and relevant native capabilities.
- Design shot timestamps and bounded rewind policy.
- Maintain historical player/vehicle state at a bounded cadence.
- Validate weapon, cadence, range, and hit result using server capabilities.
- Publish authoritative damage and death results.
- Add diagnostics for shot-to-result latency and rejected requests.

**Acceptance**
- Clients cannot directly declare authoritative damage or kills.
- Historical rewind is bounded and timestamp validation is server-controlled.
- Unsupported server-side hit validation is documented, with a clearly scoped fallback and its security limitations.

**Tests possible alone:** Historical-state lookup, timing math, malformed shot validation.  
**Requires multiple clients:** Actual hit consistency and fairness under asymmetric latency.

### Phase 7 — Interest management and performance

**Tasks**
- Add per-entity recipient selection and distance hysteresis.
- Reduce update rates for stationary/distant entities.
- Measure bandwidth and CPU cost.
- Test high entity counts with synthetic entities where possible.
- Tune snapshot rates and interpolation delay from recorded traces.
- Verify no backlog develops during sustained load.

**Acceptance**
- State traffic scales with relevant entities rather than all world entities.
- No unbounded queues or histories.
- Performance metrics remain within agreed server/client budgets.
- Reduced update rates do not break critical lifecycle or occupancy events.

### Phase 8 — Multiplayer validation and release

**Tasks**
- Run controlled two-client tests on TBOGT.
- Test asymmetric latency, jitter, loss, and reconnects.
- Test on-foot movement, vehicle driving, passenger occupancy, ownership handoff, combat, death, and respawn.
- Compare with NativeMP and other resource configurations without changing several variables at once.
- Test base GTA IV and TLAD after TBOGT is stable.
- Document installation, configuration, known limitations, and diagnostics.

**Acceptance**
- No multi-minute stale state under tested conditions.
- Vehicle occupancy converges correctly.
- Remote movement is smooth and stale entities recover.
- Combat results are consistent within documented latency/rewind limits.
- No server process closure or resource crash in the supported test matrix.
- Known limitations and compatibility are documented.

## 3. Test matrix

| Test | Solo harness | One client + server | Two clients |
|---|---:|---:|---:|
| Schema and validation | Yes | Yes | Optional |
| Sequence ordering | Yes | Yes | Optional |
| Clock offset logic | Yes | Yes | Better |
| Interpolation/extrapolation | Yes | Yes | Real validation |
| Session handshake | Partial | Yes | Yes |
| Server relay | No | Self-round-trip only | Yes |
| Player visibility | No | Limited | Yes |
| Vehicle ownership transfer | Simulated | Limited | Yes |
| Occupancy consistency | Simulated | Limited | Yes |
| Combat hit consistency | Simulated | Limited | Yes |
| Asymmetric latency | Simulated | One-sided network shaping | Yes |
| TBOGT crash reproduction | No | Depends on server access | Not necessarily |

## 4. Controlled test methodology

Change one variable at a time. Record:
- Server and client build/version.
- Episode and game configuration.
- Loaded resources and load order.
- NativeMP setting.
- Server sync method and interval.
- Network event type used.
- Client ping and observed update age.
- Server CPU/load where available.
- Test start/end times and exact reproduction steps.

For the reported TBOGT crash, preserve the complete log and process exit details. A clean resource-stop message is not itself an explanation for why the server process closed.

## 5. Initial configuration policy

Do not tune server-wide synchronization CVars as a substitute for diagnosing the resource. Record the current values first, especially:
- `iv_episode`
- `iv_nativemultiplayer`
- `syncmethod`
- `syncinterval`
- `syncpacketpriority`
- `syncpacketreliable`
- `syncpacketunsequenced`
- `streaminterval`
- `streamindistance`
- `streamoutdistance`

Test one configuration change at a time and retain a known-good baseline.

## 6. Risks and blockers

| Risk | Mitigation |
|---|---|
| TBOGT server closes with custom resources | Minimal compatibility matrix and full crash evidence |
| Network events are reliable/ordered | Verify actual behavior; coalesce before sending; investigate alternate transport if required |
| GTA IV physics cannot be safely predicted | Use conservative correction rather than false prediction |
| Server lacks combat collision APIs | Explicitly scope client-assisted fallback and security limits |
| No second tester available | Build harness now; defer real multiplayer acceptance |
| NativeMP/custom sync conflict | Test controlled configurations and avoid dual authority |
| Event/property differs by episode | Runtime capability probe and documented compatibility matrix |

## 7. Completion definition

The project is complete only when all supported subsystems have:
- A documented authority model.
- Defined message schemas and lifecycle transitions.
- Bounded queues, buffers, and history.
- Explicit stale/recovery behavior.
- Diagnostics.
- Automated/synthetic tests where possible.
- Real multiplayer test evidence for behavior that cannot be proven solo.

## 8. References

- GTA Connected Server Configuration: https://wiki.gtaconnected.com/ServerConfiguration
- GTA Connected Server Sync Methods: https://wiki.gtaconnected.com/ServerSyncMethods
- GTA Connected Network Events: https://wiki.gtaconnected.com/NetworkEvents
- GTA Connected scripting interface: https://wiki.gtaconnected.com/ScriptingInterface
- https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- https://snapnet.dev/blog/netcode-architectures-part-3-snapshot-interpolation/


## 9. Confirmed development environment

Recorded from the user on 2026-12-21:
- GTA Connected server: **1.7.3**.
- GTA Connected client: **latest available** (the official downloads page currently lists **1.10.2**).
- The official network-version compatibility table groups client 1.10.2 and server 1.7.3 under **Network Version 29**.
- Target episode: TBOGT; verify the actual server setting is `iv_episode=2`.

This version pair is protocol-version aligned according to the official compatibility table. It does not prove TBOGT-specific script API behavior. Phase 1 must still run the read-only capability probe against the actual server/client installation. The exact client build should be logged by the probe rather than inferred from the word "latest".

References:
- https://gtaconnected.com/downloads/
- https://gtaconnected.com/networkVersions/


## 10. Compatibility probe implementation status

A separate resource, `CustomSyncProbe`, has been added on the planning branch. It is deliberately isolated from the existing `CustomSync` resource.

Probe files:
- `CustomSyncProbe/meta.xml`
- `CustomSyncProbe/server/main.js`
- `CustomSyncProbe/client/main.js`

The probe is diagnostic-only:
- Reads player and vehicle properties behind per-read exception guards.
- Attempts to enumerate vehicle occupants without changing seats or ownership.
- Logs candidate entry/exit callbacks and `OnAddIVNetworkEvent` payload fields.
- Sends one small round-trip message through each documented custom event function.
- Does not cancel native IV events, change syncers, move entities, set health, or relay damage.
- Supports a manual `/syncprobe` client command and server-console `syncprobe` command for repeat scans after spawning/entering a vehicle.

**Not yet runtime-verified:** the resource has not been run on the user's server/client. Static source review is not proof that the event handlers or properties work in TBOGT. No second-client test is available, so no cross-client synchronization conclusion can be drawn.

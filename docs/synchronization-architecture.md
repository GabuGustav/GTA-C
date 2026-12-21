# CustomSync-TBOGT Synchronization Architecture

**Status:** Design proposal — not implemented  
**Target:** GTA Connected, Grand Theft Auto IV: The Ballad of Gay Tony (TBOGT)  
**Repository baseline:** `resources` at `b9000e2e1109953ed67cf9e4e758b6ec9a847faa`  
**Working branch:** `docs/customsync-tbogt-sync-plan`

## 1. Purpose

Design a synchronization resource for TBOGT that provides responsive local movement, smooth and timely remote entity presentation, coherent vehicle occupancy, fairer combat under latency, and recoverable behavior when updates are delayed or lost.

The design must be based on GTA Connected's actual scripting and networking capabilities. It must not assume that functionality available in other multiplayer engines is exposed by GTA Connected.

This document is a design baseline. It does not authorize implementation before the compatibility gate and protocol review are complete.

## 2. User-observed problems to solve

The reported multiplayer symptoms are:

- Remote players and vehicles can remain frozen or stale for minutes.
- A player may appear to occupy a vehicle for one participant while the vehicle appears parked for another.
- Reconnecting or exiting a vehicle can make the player's occupancy disappear or change abruptly.
- Gunshots can appear to miss for the victim while the shooter sees a hit or kill.
- The user's reported ping was approximately 300–320 ms, while other participants reported approximately 1–10 ms.
- The issue was also observed with CustomSync and NativeMP disabled, so it must not be attributed solely to CustomSync.
- Base GTA IV resources reportedly cause the server process to close when joining through either DLC episode. This is a separate compatibility/crash investigation, not proof of a synchronization defect.

Minutes-long stale states are not an acceptable normal consequence of a 300 ms connection. The investigation must distinguish latency from packet/event backlog, stalled updates, resource conflicts, ownership errors, server load, and entity-streaming behavior.

## 3. Design principles

1. **Server-authoritative shared state.** Clients may predict presentation, but the server validates ownership and consequential shared state.
2. **Predict locally; interpolate remotely.** Do not make the local player's controls wait for a round trip. Render remote entities from buffered authoritative states where feasible.
3. **Separate state streams from discrete events.** Frequent movement updates and infrequent critical events have different delivery and recovery requirements.
4. **Newest valid state wins.** Older snapshots must never overwrite newer state.
5. **Bound every buffer and history.** No unbounded queues or indefinite stale entities.
6. **Explicit lifecycle and ownership.** Spawn, despawn, death, respawn, vehicle entry/exit, and ownership transfer are first-class transitions.
7. **Combat uses historical context.** Hit validation must account for the time at which a shot was fired, within strict server-controlled limits.
8. **Instrument before tuning.** Measure update age, sequence gaps, queue/backlog symptoms, correction magnitude, and server processing time.
9. **Compatibility is a gate.** No networking implementation is considered valid until the minimal resource is shown to run in TBOGT.
10. **No assumed API.** Every native, event, property, and network behavior must be verified against the target GTA Connected version.

## 4. Target architecture

### 4.1 Client responsibilities

- Sample local player input and state.
- Predict the local player's immediate movement only where the underlying GTA IV simulation can be reconciled safely.
- Send sequenced state/input messages.
- Maintain bounded snapshot buffers for remote entities.
- Interpolate remote players and vehicles.
- Apply short, bounded extrapolation only when necessary.
- Smooth small corrections and use explicit hard-resynchronization rules for large discontinuities.
- Present provisional combat feedback without treating it as authoritative damage.
- Report diagnostics and resource/API capability results.

### 4.2 Server responsibilities

- Maintain the authoritative registry of connected players and synchronized entities.
- Validate sender identity, message shape, sequence, timestamp plausibility, entity ownership, and movement bounds.
- Assign and revoke vehicle/entity ownership.
- Maintain bounded state history for interpolation support and future combat rewind.
- Distribute state only to clients that need it.
- Resolve lifecycle and occupancy transitions.
- Validate combat outcomes and publish authoritative results.
- Expire stale state and initiate recovery rather than relaying it indefinitely.

### 4.3 Logical server modules

| Module | Responsibility |
|---|---|
| Transport adapter | Wraps only verified GTA Connected network functions |
| Protocol validator | Message schema, version, sequence and timestamp checks |
| Clock service | Server-relative time and client clock-offset estimates |
| Entity registry | Player/vehicle identity and lifecycle |
| Ownership manager | Application-level authority and safe handoff, coordinated with GTA Connected's built-in entity syncer |
| Player state service | Accepted player movement/state |
| Vehicle state service | Accepted vehicle physics/state |
| Occupancy service | Driver/passenger relationship and transition state |
| Interest manager | Recipient selection and streaming relevance |
| History service | Bounded timestamped state history |
| Combat service | Shot validation, rewind window and damage outcomes |
| Diagnostics service | Metrics, traces, counters and test hooks |

### 4.4 Logical client modules

| Module | Responsibility |
|---|---|
| Capability probe | Reports supported events, properties and natives |
| Input/state sampler | Captures local state |
| Prediction controller | Predicts supported local movement |
| Snapshot receiver | Validates and orders incoming states |
| Interpolation buffer | Maintains bounded remote history |
| Entity presenter | Applies remote player/vehicle presentation |
| Occupancy presenter | Applies coherent seat/vehicle transitions |
| Combat presenter | Displays provisional and confirmed outcomes |
| Diagnostics HUD/logger | Exposes timing and synchronization health |

These are logical responsibilities, not a final file layout.

## 5. Synchronization model

### 5.1 Local player

The local player should respond immediately to local controls. The client may predict movement, but prediction is only viable if the game exposes enough input/state control to replay or correct it without fighting the native physics and animation systems.

The server's accepted state must include an acknowledgement of the latest processed input/command sequence if an input-replay model is proven feasible. The client can then discard acknowledged inputs and replay the remaining inputs over the authoritative state.

If GTA Connected does not expose a suitable input or simulation interface, use a more conservative correction model. Do not pretend position snapshots alone constitute full prediction/reconciliation.

### 5.2 Remote players

Remote players should be rendered slightly behind estimated server time, using two valid snapshots where possible. Interpolation delay should adapt to observed jitter and update cadence within configured bounds.

If the buffer underruns:
- Extrapolate only for a short configured grace period.
- Reduce confidence as the state ages.
- After the grace period, mark the entity stale and request/await resynchronization.
- Never extrapolate indefinitely.

### 5.3 Vehicles

Vehicles require their own state model because position-only correction is insufficient for physics-driven entities.

Candidate state includes:
- Stable server entity identifier and generation.
- Position and orientation.
- Linear and angular velocity, if available and meaningful.
- Health and engine state, if writable and supported.
- Driver and passenger occupancy.
- Ownership epoch and update sequence.
- Discontinuity flags for spawn, teleport, respawn, or major correction.

Vehicle physics must not be simultaneously driven by competing owners. The owner model and the presentation model must be explicit. The ability to set remote vehicle velocity/position safely must be verified in TBOGT.

### 5.4 Occupancy

Occupancy is a state machine, not merely a field copied from a player snapshot.

Proposed states:
- On foot.
- Entering vehicle.
- Seated as driver.
- Seated as passenger.
- Exiting vehicle.
- Transition unresolved.

The current GTA Connected documentation identifies `ped.vehicle` as a shared read-only property with GTA IV compatibility explicitly displayed. It is a candidate for observing current occupancy on the server and client. More importantly, `vehicle.getOccupants()` is a shared server/client method whose page explicitly displays GTA IV compatibility and returns an indexed array of all peds in a vehicle. Use these as the primary occupancy observations, then compare their results for consistency. `ped.isEnteringVehicle` is similarly documented as shared and GTA IV-compatible. By contrast, GTA IV compatibility for `ped.seat`, `ped.isExitingVehicle`, and the vehicle-entry/exit event callbacks is unspecified or incomplete. All require runtime verification in TBOGT.

Design:
- Poll `ped.vehicle` to establish current occupancy where supported.
- Use verified event callbacks and entering/exiting flags as transition hints only.
- Do not treat an early enter event as proof that the ped successfully became seated.
- Verify `ped.seat` before using it to distinguish driver/passenger seats.
- Keep transition IDs and timeout-based reconciliation so delayed events cannot undo a newer observed state.
- If server-side occupancy polling fails in the target build, explicitly downgrade to client-reported observations with weaker trust and periodic reconciliation.

The server arbitrates protocol state and ownership. Actual occupancy authority depends on the verified server-side properties and must not be overstated.

### 5.5 Combat

Before inventing custom hit detection, investigate GTA Connected's GTA IV `OnAddIVNetworkEvent` path and native event type `WEAPON_DAMAGE_EVENT` (type 3). The platform documentation says GTA IV damage events are not automatically synchronized under custom sync when NativeMP is disabled. This path may address damage replication, but it must not be mistaken for server-side hit validation or lag compensation. See [gtac-api-compatibility-research.md](gtac-api-compatibility-research.md).

Combat must be designed now and implemented after stable player/vehicle state.

Proposed flow:
1. Client reports a shot attempt with a monotonic shot sequence, weapon/action data, and a client timestamp.
2. Server maps the timestamp into a bounded server-time window using measured clock offset and latency estimates.
3. Server retrieves historical target/shooter state for the permitted rewind time.
4. Server validates weapon, range, fire cadence, line-of-sight capabilities, and other available constraints.
5. Server decides the authoritative hit/damage result.
6. Clients receive the confirmed outcome; provisional local effects may be corrected.

Do not trust a client-provided timestamp or claimed hit as truth. If GTA Connected does not expose enough collision/raycast/native functionality server-side, the design must explicitly choose a constrained client-assisted validation model and document its security limitations.

## 6. Transport strategy

The protocol separates:

- **High-frequency state:** replaceable, sequenced, timestamped snapshots.
- **Critical discrete events:** ownership, occupancy, spawn/despawn, death/respawn, and confirmed combat outcomes.
- **Requests:** client intents that require server validation.
- **Diagnostics:** opt-in or rate-limited telemetry.

Important GTA Connected documentation finding: both `triggerNetworkEvent` and `triggerNetworkEventUnreliable` are currently documented as reliable and ordered. The latter's name therefore cannot be treated as proof of unreliable delivery. The implementation must not assume it avoids reliable ordered head-of-line behavior until this discrepancy is resolved through source inspection or controlled packet-loss/ordering tests.

The server also exposes regular element synchronization configuration (`syncmethod`, `syncinterval`, packet priority/reliability flags, and `iv_nativemultiplayer`). These settings must be recorded and tested as part of the environment. They must not be changed blindly to compensate for a resource-level defect.

## 7. Timing and state freshness

- Use a server-relative clock for authoritative ordering.
- Use monotonic sequence numbers per sender and per entity/stream.
- Treat client wall-clock timestamps as hints until clock offset and drift are estimated.
- Track receive time separately from claimed sample time.
- Reject duplicate and older sequence numbers.
- Reject implausible future timestamps and excessively old messages.
- Keep snapshot history bounded by both count and time.
- Track snapshot age at render time, not just buffer depth.
- Separate network latency from server processing delay and client frame delay in diagnostics.

## 8. Interest management

Start with conservative distance-based relevance, but make it entity- and subsystem-aware.

- Nearby players and vehicles receive high-detail updates.
- Distant entities receive reduced-rate updates or are not synchronized if they are not streamed.
- Critical lifecycle and ownership events bypass ordinary distance filtering when a recipient needs them to maintain consistency.
- Hysteresis prevents rapid stream-in/stream-out oscillation.
- The system must respect GTA Connected's own element streaming limits and avoid duplicating built-in work unnecessarily.

## 9. Failure and recovery rules

| Failure | Required response |
|---|---|
| Missing snapshot | Continue interpolation briefly, then bounded extrapolation |
| Out-of-order snapshot | Discard if older than accepted sequence/time |
| Long stale period | Mark stale and request/rebuild state |
| Client disconnect | Revoke ownership and resolve dependent entities |
| Owner disconnects | Server selects a valid new owner or returns entity to server control |
| Vehicle destroyed | Broadcast one authoritative lifecycle transition |
| Conflicting occupancy | Server resolves using transition ordering and current entity state |
| Teleport/respawn | Flush obsolete interpolation history and establish a new baseline |
| Malformed message | Reject safely, count, and rate-limit diagnostics |
| Resource restart | Rebuild state from a fresh handshake; do not trust old client cache |
| Clock jump | Fall back to sequence/receive-time logic until clock estimate stabilizes |

## 10. Diagnostics requirements

At minimum, collect:
- Client-reported ping and server-observed timing where available.
- Snapshot send interval and receive interval.
- Snapshot age and interpolation buffer depth.
- Sequence gaps, duplicates, and out-of-order counts.
- Time spent in stale/extrapolation states.
- Position/heading correction magnitude.
- Ownership request, grant, revoke, and timeout counts.
- Occupancy transition failures.
- Server handler processing time and resource-level update-loop duration.
- Combat request-to-confirmation latency and rejection reason.

Diagnostics must be bounded and must not flood the same network channel being diagnosed.

## 11. Non-goals

- Replacing GTA Connected's entire networking stack.
- Guaranteeing low ping or eliminating physical network latency.
- Full deterministic rollback of GTA IV's entire world simulation.
- Trusting clients to authoritatively declare hits, kills, seat assignments, or vehicle ownership.
- Supporting all GTA IV episodes in the first implementation.
- Modifying the existing `CustomSync` implementation as a shortcut.

## 12. Acceptance criteria for the architecture

The design is ready for implementation only when:
- Every message category has a defined owner, direction, schema, sequence rule, timestamp rule, and recovery behavior.
- Every GTA Connected API dependency has a documented source or a test requirement.
- The TBOGT compatibility gate is explicit.
- Movement, vehicle, occupancy, and combat state ownership are unambiguous.
- Buffer limits, stale timeouts, and correction policies are defined.
- The test plan distinguishes simulated tests from real multiplayer validation.
- Open questions and unsupported assumptions are listed rather than silently treated as facts.

## 13. References

- GTA Connected Scripting Interface: https://wiki.gtaconnected.com/ScriptingInterface
- GTA Connected Network Events: https://wiki.gtaconnected.com/NetworkEvents
- GTA Connected `addNetworkHandler`: https://wiki.gtaconnected.com/addNetworkHandler
- GTA Connected `triggerNetworkEvent`: https://wiki.gtaconnected.com/triggerNetworkEvent
- GTA Connected `triggerNetworkEventUnreliable`: https://wiki.gtaconnected.com/triggerNetworkEventUnreliable
- GTA Connected Server Configuration: https://wiki.gtaconnected.com/ServerConfiguration
- GTA Connected Server Sync Methods: https://wiki.gtaconnected.com/ServerSyncMethods
- Gabriel Gambetta, Client-Side Prediction and Server Reconciliation: https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- SnapNet, Netcode Architectures Part 3: Snapshot Interpolation: https://snapnet.dev/blog/netcode-architectures-part-3-snapshot-interpolation/
- geckos.io Snapshot Interpolation reference implementation: https://github.com/geckosio/snapshot-interpolation


### Platform syncer integration note

GTA Connected already exposes `element.syncer` and server-side `element.setSyncer`. Its documentation warns that a vehicle syncer should not be assigned to someone other than the driver because this can make driving very laggy. The resource must first determine how the platform's native syncer relates to the custom protocol. Application ownership epochs must not compete with or override native syncer authority without a tested reason. See [gtac-api-compatibility-research.md](gtac-api-compatibility-research.md).

# CustomSync-TBOGT Network Protocol

**Status:** Proposed protocol — not implemented  
**Parent design:** [synchronization-architecture.md](synchronization-architecture.md)

## 1. Protocol goals

- Reject stale, duplicate, malformed, or unauthorized updates.
- Keep high-frequency state bounded and replaceable.
- Make important state transitions explicit and recoverable.
- Avoid relying on client wall-clock time as authoritative.
- Support diagnostics without excessive traffic.
- Remain implementable using only verified GTA Connected argument types and functions.

## 2. Transport constraints and unresolved GTA Connected behavior

GTA Connected documents custom network events as the client/server scripting communication mechanism. Server-side handlers receive the sending client as their first callback argument.

The current documentation for both `triggerNetworkEvent` and `triggerNetworkEventUnreliable` says network events are reliable and ordered. Despite the latter function's name, this design does **not** assume unreliable/unordered delivery. Before selecting the snapshot transport, investigate implementation/source or run controlled tests that measure:
- Whether either function has different reliability behavior in the actual server/client build.
- Whether large or frequent events queue behind older events.
- Whether event arguments have size/rate limits.
- Whether event delivery is affected by resource or endpoint processing stalls.
- Whether packet flags/CVars apply to custom network events or only regular element synchronization.

Until resolved, the transport adapter is a design seam, not a promise of a particular delivery mode.

## 3. Message envelope

All application messages should conceptually carry:

| Field | Type | Meaning |
|---|---|---|
| `protocolVersion` | integer | Reject incompatible protocol versions |
| `messageType` | string or compact integer | Message category |
| `sessionId` | server-issued identifier | Prevent messages from a previous connection session being reused |
| `senderSequence` | integer | Monotonic per sender/session |
| `sampleTime` | server-relative time or validated client time | When the state was sampled |
| `entityId` | integer/string | Stable server-issued entity identity, where relevant |
| `entityGeneration` | integer | Distinguishes a reused ID after despawn/recreation |
| `ownershipEpoch` | integer | Invalidates messages from a previous owner |
| `payload` | object/array of supported primitive values | Message-specific data |

This is a logical schema. GTA Connected's actual supported serialization types and size constraints must be verified. The envelope may need to be flattened into positional arguments or arrays.

## 4. Message categories

### 4.1 Handshake and capability negotiation

**Client → Server: `HELLO`**
- Protocol version.
- Resource build identifier.
- Episode/build identifier if exposed.
- Capability probe results.
- Client session nonce.

**Server → Client: `WELCOME`**
- Accepted protocol version.
- Server session ID.
- Server time sample.
- Configured snapshot/heartbeat intervals.
- Supported feature flags.
- Initial entity/ownership baseline.

If the client and server disagree on a required capability, disable the affected subsystem explicitly rather than continuing partially initialized.

### 4.2 Player state

**Client → Server: `PLAYER_STATE`**
- Sequence and sample time.
- Position and orientation.
- Velocity if supported and useful.
- Movement/stance/action state where supported.
- Health/armour only as claims to validate, not as authority.
- Vehicle/seat reference only as an occupancy claim.
- Input sequence acknowledgement metadata if input prediction is implemented.

**Server → Interested clients: `PLAYER_STATE`**
- Server-accepted sequence/time.
- Authoritative or accepted player state.
- State flags/discontinuity marker.
- Last processed input sequence, if supported.

The exact state fields depend on verified GTA Connected player properties and writable controls.

### 4.3 Vehicle state

**Owner client → Server: `VEHICLE_STATE`**
- Entity ID and generation.
- Ownership epoch.
- Sequence and sample time.
- Position/orientation.
- Linear/angular velocity if supported.
- Relevant health/engine state as claims.

**Server → Interested clients: `VEHICLE_STATE`**
- Accepted state and server sequence.
- Ownership epoch.
- Discontinuity/lifecycle flags.

Only the current owner may submit normal vehicle state. A stale owner epoch is rejected.

### 4.4 Ownership

- `OWNERSHIP_REQUEST`
- `OWNERSHIP_GRANT`
- `OWNERSHIP_REVOKE`
- `OWNERSHIP_DENIED`
- `OWNERSHIP_HEARTBEAT`

Ownership grants include an incrementing application-level epoch. All custom updates from earlier epochs are invalid after a handoff. The server resolves timeouts and disconnects.

This application authority is separate from GTA Connected's native element syncer. The platform exposes a server-controlled `element.syncer` / `element.setSyncer` mechanism, with a warning against assigning a vehicle syncer to anyone other than its driver. The implementation must probe native syncer behavior first and must not create a competing vehicle authority layer. Custom ownership epochs should guard custom protocol messages; native syncer assignment remains under a separately verified policy.

### 4.5 Occupancy

- `OCCUPANCY_REQUEST`
- `OCCUPANCY_ACCEPTED`
- `OCCUPANCY_REJECTED`
- `OCCUPANCY_RELEASED`
- `OCCUPANCY_RESYNC`

The current documented API makes `vehicle.getOccupants()` (shared server/client method, GTA IV compatibility shown) and `ped.vehicle` (shared property, GTA IV compatibility shown) the primary occupancy observations. Compare both to detect inconsistent state. `ped.isEnteringVehicle` is also shared with GTA IV compatibility shown. Compatibility for `ped.seat`, `ped.isExitingVehicle`, and vehicle transition events is not sufficiently established.

Each protocol transition carries a transition ID, player ID, vehicle ID/generation, requested seat when verified, and expected prior state. The server should reconcile requests against its observed `ped.vehicle` state where that property works in TBOGT. Never infer a confirmed seat from an early enter event. If server occupancy observation is unavailable, client-reported state must be labeled as a weaker trust fallback. Delayed transitions cannot overwrite a newer accepted transition.

### 4.6 Lifecycle

- `ENTITY_CREATE`
- `ENTITY_DESTROY`
- `PLAYER_DEATH`
- `PLAYER_RESPAWN`
- `ENTITY_BASELINE`
- `RESYNC_REQUEST`
- `RESYNC_RESPONSE`

Lifecycle events are idempotent and versioned. A new generation invalidates old snapshots for the previous entity instance.

### 4.7 Combat

Investigate the platform's GTA IV `OnAddIVNetworkEvent` event and `WEAPON_DAMAGE_EVENT` type 3 before finalizing the custom combat transport. In custom-sync mode, GTA Connected documents that native player-damage events are not automatically synchronized. The event payload's `Data1`/`Data2` meaning must be established from verified documentation or runtime traces; never infer it. Damage-event relay and lag-compensated hit validation are separate features.

- `SHOT_REQUEST`
- `SHOT_RESULT`
- `DAMAGE_CONFIRMED`
- `COMBAT_RESYNC`

A shot request includes a unique shot sequence, weapon/action identifiers, aim/origin information available to the client, and a timestamp subject to server validation. The server determines whether it can validate the shot with available GTA Connected APIs. Clients never submit an authoritative hit/kill result.

## 5. Sequence and ordering rules

- Sequences are monotonically increasing within a session and stream.
- The receiver tracks the newest accepted sequence for each sender/entity/stream.
- Duplicate or older state updates are discarded.
- Sequence gaps are counted; they do not automatically imply a fatal error.
- Critical events have their own event sequence or transition ID and are idempotent.
- Entity generation and ownership epoch are checked before accepting state.
- On reconnect or resource restart, a new session handshake resets the sequence domain.

## 6. Time model

Use server-relative time as the authoritative timeline.

The server periodically sends time samples. The client estimates clock offset and drift using multiple samples and round-trip measurements where possible. Client timestamps remain untrusted and are clamped to a permitted window.

Keep distinct:
- Client sample time.
- Server receive time.
- Server acceptance time.
- Client presentation/render time.

Do not compare raw client `Date.now()` values across machines as if they shared a clock.

## 7. Rate and queue policy

Initial values are test parameters, not final commitments:

| Stream | Initial design range | Notes |
|---|---:|---|
| Player state | 20–30 Hz | Tune from observed jitter and message cost |
| Owned vehicle state | 20–30 Hz | May vary with motion and relevance |
| Stationary/low relevance state | Reduced rate | Must not conceal lifecycle transitions |
| Ownership/occupancy/lifecycle | Event-driven | Explicit acknowledgement/recovery |
| Heartbeat | 1–2 Hz | Detect stale sessions; tune after testing |
| Clock sample | 1–2 Hz initially | Enough to estimate offset/drift |
| Combat | Event-driven | Validate rate/cadence server-side |

If transport is reliable and ordered, a sender-side coalescing queue should retain the newest unsent state per entity rather than enqueueing every obsolete intermediate snapshot. This only helps before transmission; it cannot remove an already queued transport backlog. If GTA Connected provides no way to prevent such backlog, that becomes a blocking platform limitation.

## 8. Validation

For every incoming message, validate:
1. Sender is connected and has an active session.
2. Protocol version and message type are supported.
3. Required fields exist and have valid types.
4. Numeric values are finite and within plausible bounds.
5. Sequence is newer than the accepted sequence.
6. Timestamp is within the allowed window.
7. Entity exists and generation matches.
8. Sender has the required ownership epoch/permission.
9. Rate is within per-message limits.
10. State transition is legal from the current state.

Malformed messages are rejected without throwing uncaught exceptions. Repeated abuse can be rate-limited and logged.

## 9. Snapshot buffer policy

Each remote entity maintains a bounded buffer ordered by server sample time/sequence.

- Reject duplicate and stale entries.
- Cap the number of snapshots.
- Cap history duration.
- Estimate jitter and adapt interpolation delay within configured minimum/maximum bounds.
- Prefer interpolation between two known snapshots.
- Permit only short extrapolation.
- Mark stale after a defined timeout and request a baseline.
- Flush history on teleport, respawn, generation change, or major discontinuity.

## 10. Interest management

The server determines recipients per entity and subsystem. Relevance uses streamed state and distance with hysteresis. Critical events are sent to all clients that need to update their state, even if ordinary movement snapshots are filtered.

## 11. Error codes and recovery

Suggested internal reasons:
- `BAD_VERSION`
- `BAD_SCHEMA`
- `BAD_TIMESTAMP`
- `STALE_SEQUENCE`
- `UNKNOWN_SESSION`
- `UNKNOWN_ENTITY`
- `GENERATION_MISMATCH`
- `OWNERSHIP_MISMATCH`
- `INVALID_TRANSITION`
- `RATE_LIMITED`
- `CAPABILITY_UNAVAILABLE`

Error responses should be rate-limited. Most invalid state updates should be dropped and counted; clients should request a fresh baseline only when state consistency is genuinely lost.

## 12. Open protocol questions

- Does `triggerNetworkEventUnreliable` differ from `triggerNetworkEvent` in the target build despite identical documentation claims?
- What are custom event size, rate, and serialization limits?
- Can server scripts inspect or control the relevant GTA IV player/vehicle state?
- Which client events actually fire for vehicle entry/exit in TBOGT?
- Can remote vehicle position/velocity be safely controlled without fighting built-in synchronization?
- Can the server validate weapon range, line of sight, and hit geometry?
- Does server sync configuration affect custom network events or only regular element synchronization?
- Is there a supported way to measure server receive/send timing beyond client ping?

## 13. References

- https://wiki.gtaconnected.com/NetworkEvents
- https://wiki.gtaconnected.com/addNetworkHandler
- https://wiki.gtaconnected.com/triggerNetworkEvent
- https://wiki.gtaconnected.com/triggerNetworkEventUnreliable
- https://wiki.gtaconnected.com/ServerConfiguration
- https://wiki.gtaconnected.com/ServerSyncMethods
- https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- https://snapnet.dev/blog/netcode-architectures-part-3-snapshot-interpolation/

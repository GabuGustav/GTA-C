# Custom Sync — GTA IV Episode Compatibility Plan

**Status:** Research and test plan; no replacement synchronization implementation yet  
**Working branch:** `research/custom-sync-episode-compatibility`  
**Target episodes:** GTA IV Main Story (0), The Lost and Damned (1), The Ballad of Gay Tony (2)  
**Runtime baseline reported by user:** GTA Connected client 1.10.2, server 1.7.3, network version 29. Log the actual installed versions during every test run.

## 1. Objective

Establish whether one new synchronization design can operate reliably in all three GTA IV episodes. Do not infer cross-episode support from a successful TBOGT test, from a generic API page, or from matching client/server network versions.

The investigation must answer separately:

1. Does the resource load, run, and stop cleanly in each episode?
2. Can client and server exchange custom network events in each episode?
3. Can the server observe the player/entity state required by the protocol?
4. Can clients observe and present the same state consistently?
5. Does GTA Connected's built-in entity syncer already provide some or all of the required vehicle synchronization?
6. Can a single server configured with `iv_episode=-1` host players in different IV episodes without entity identity, streaming, or synchronization collisions?

The last item is a separate mixed-episode test. Passing the three single-episode tests does not prove mixed-episode operation.

## 2. Episode matrix

GTA Connected documents these episode IDs:

| `iv_episode` | Episode | Required test |
|---:|---|---|
| 0 | GTA IV Main Story | Dedicated single-episode test |
| 1 | The Lost and Damned | Dedicated single-episode test |
| 2 | The Ballad of Gay Tony | Dedicated single-episode test |
| -1 | Any IV episode | Mixed-episode test; elements are instanced per episode |

Run the same probe build and test sequence for each row. Record the actual active client episode using the documented client variable `gta.ivEpisode`, where readable. Record the server's configured `iv_episode` from its actual configuration; do not infer it from the connecting client.

Source: https://wiki.gtaconnected.com/Resources/GTAIV/Episodes  
Source: https://wiki.gtaconnected.com/gta.ivEpisode

## 3. Evidence rules

Every capability receives one of these statuses **per episode, per side, and per tested build**:

- **Documented:** The current GTA Connected API reference describes the API. This is not episode-level proof.
- **Runtime verified:** A controlled test succeeded and the logs capture the inputs, outputs, build, episode, and side.
- **Failed in test:** A controlled test failed. Include the exact error/result; do not automatically label it unsupported.
- **Unsupported:** Explicitly documented as unavailable or confirmed by a reproducible platform limitation.
- **Unknown:** Not tested or evidence is incomplete.

Never merge client and server results into one status. Never convert missing compatibility metadata into an unsupported claim.

## 4. Important documentation findings to validate

### Custom network events

The current documentation says both `triggerNetworkEvent` and `triggerNetworkEventUnreliable` send events reliably and in order. Both pages lack episode compatibility information. The name “Unreliable” must not be treated as proof of unreliable delivery.

Test both functions in each episode using:
- Client-to-server request and server-to-client response.
- Server-to-client broadcast to all connected test clients.
- A small bounded sequence with IDs to detect missing, duplicate, and reordered application messages.
- Controlled sustained message load, measuring response delay and backlog symptoms.
- Resource stop/restart and reconnect behavior.

Only send documented serializable values (bool, integer, float, string, arrays, Vec2, Vec3, and server-created elements). Do not send arbitrary JavaScript objects.

Sources:
- https://wiki.gtaconnected.com/triggerNetworkEvent
- https://wiki.gtaconnected.com/triggerNetworkEventUnreliable
- https://wiki.gtaconnected.com/NetworkEvents

### Entity position and velocity

- `element.position` is documented as a shared read/write property for players and vehicles. Its page notes that changing a player element's position requires a network event sent to that player's client due to a sync limitation. Episode compatibility is not declared.
- `physical.velocity` is documented as **client-only**, even though its listed types include players and vehicles. Do not design a server-side dependency on this property.
- The actual ability to move a remote vehicle, preserve physics, and avoid fighting native synchronization must be tested on clients in every episode.

Sources:
- https://wiki.gtaconnected.com/element.position
- https://wiki.gtaconnected.com/physical.velocity

### Occupancy

- `ped.vehicle` is documented as shared/read-only, but has no compatibility declaration.
- `vehicle.getOccupants()` is documented as shared, but has no compatibility declaration.
- `ped.seat` and entry/exit event compatibility must be verified independently.
- `OnPedEnteringVehicle` and `OnPedEnteredVehicle` are documented client events, but neither page declares episode compatibility.
- Do not treat an entry-start callback as proof that the ped became seated. Compare event observations against current occupancy properties and repeat polling.

Sources:
- https://wiki.gtaconnected.com/ped.vehicle
- https://wiki.gtaconnected.com/vehicle.getOccupants
- https://wiki.gtaconnected.com/ped.seat
- https://wiki.gtaconnected.com/OnPedEnteringVehicle
- https://wiki.gtaconnected.com/OnPedEnteredVehicle

### Built-in syncer

- `element.syncer` is documented as shared/readable; only the server can set it.
- `element.setSyncer(clientId, forced)` is documented as server-only.
- GTA Connected warns that setting a vehicle's syncer to someone other than its driver can make the vehicle very laggy.
- Neither page declares GTA IV episode compatibility.

First observe the default syncer and driver relationship. Do not call `setSyncer` or force ownership changes during the initial read-only tests. Any later mutation test must be isolated and explicitly controlled.

Sources:
- https://wiki.gtaconnected.com/element.syncer
- https://wiki.gtaconnected.com/element.setSyncer

### GTA IV native network events

`OnAddIVNetworkEvent` is documented for server and client, but its page has no compatibility declaration. It exposes the sending client, event type, name, and two integer data fields. Test and log the exact callback values in each episode before assigning meaning to any payload. Do not assume that a damage event is equivalent to server-side hit validation.

Sources:
- https://wiki.gtaconnected.com/OnAddIVNetworkEvent
- https://wiki.gtaconnected.com/Resources/GTAIV/Events
- https://wiki.gtaconnected.com/NativeMultiplayer

## 5. Test sequence

Run in a private test environment. Keep the existing retired resources untouched and do not load them as dependencies.

### A. Runtime and resource baseline

For each episode:
1. Start the server with no custom resource loaded.
2. Confirm the server remains alive and record startup output.
3. Load a minimal empty diagnostic resource.
4. Confirm server and client resource-start/resource-stop behavior.
5. Record server/client versions, network version, configured episode, active client episode, NativeMP setting, sync method, and loaded resources.
6. Repeat after a clean server restart.

If a server process closes, preserve the full server log, exit code, crash report, and exact reproduction steps. Do not attribute the closure to an API or resource without isolating it.

### B. Transport baseline

For each episode:
1. Verify one client-to-server request and server-to-client reply.
2. Verify server broadcast to all connected clients.
3. Verify sender identity on the server.
4. Verify payload type/shape handling.
5. Run bounded sequence tests for loss, duplication, reordering, and latency.
6. Repeat after resource restart and client reconnect.

A one-client round trip proves only transport reachability. Cross-client relay and contention require at least two clients.

### C. Entity capability baseline

Probe server and client separately, with exception guards and explicit type/value logging:
- Player and vehicle element identity and lifecycle.
- Position and rotation read/write behavior.
- Vehicle velocity on the client.
- Health and engine state, where exposed.
- Occupancy via `ped.vehicle`, `vehicle.getOccupants()`, and `ped.seat`.
- Syncer identity and `isSyncer` observations.
- Streaming/existence behavior for the same server-created test entity.

Do not enumerate or mutate arbitrary ambient traffic as part of the first probe. Use one deliberately created test entity with a known application test token, then verify that each client resolves the same server-created element without relying on local GTA handles as network identities.

### D. Native synchronization interaction

In a controlled private session:
1. Observe a server-created test vehicle on server and client.
2. Observe its driver, syncer, position, and movement while the driver operates it.
3. Compare server and client observations over time.
4. Test a passenger joining and leaving.
5. Test driver disconnect and reconnect.
6. Only after the read-only baseline, run a separate explicit syncer reassignment experiment if needed.
7. Repeat with NativeMP enabled and disabled as separate configurations; change no other variable in the same comparison.

Do not combine application-level ownership with GTA Connected syncer reassignment until the native behavior is understood.

### E. Mixed-episode server test

After all three dedicated episode tests:
1. Configure `iv_episode=-1`.
2. Connect at least one client from each IV episode.
3. Confirm each client reports its actual episode.
4. Create one test entity per episode using the documented server-side creation path.
5. Confirm the entity is visible only in the intended episode instance, unless documentation/runtime proves otherwise.
6. Verify custom event routing and application entity IDs do not collide across episodes.
7. Confirm disconnect, resource restart, and entity cleanup remain episode-scoped.

This test requires clients running different episodes concurrently. A single client changing episodes between test runs is not a substitute.

## 6. Minimum test equipment

- One GTA Connected server using the recorded baseline.
- One client for resource lifecycle and local round-trip tests.
- Two clients for cross-client relay, remote entity visibility, and driver/passenger tests.
- Three clients, or repeated paired tests, for mixed-episode validation; ideally one client in each episode concurrently.

If only one client is available, complete the solo and one-client phases, but leave cross-client synchronization explicitly **unverified**.

## 7. Acceptance gates

**Gate 1 — Runtime:** The diagnostic resource starts/stops cleanly in all three dedicated episode configurations, or each failure is isolated and documented.

**Gate 2 — Transport:** Request/reply and broadcast behavior is understood in all three episodes. No assumption about unreliable delivery remains.

**Gate 3 — Entity model:** The server/client capability matrix identifies which state can actually be observed and changed on each side. Built-in syncer behavior is understood well enough not to fight it.

**Gate 4 — Mixed episode:** If the product requirement includes players from different episodes on one server, the `iv_episode=-1` test passes with episode-scoped entities and event routing.

**Gate 5 — Design approval:** The new architecture uses only runtime-verified capabilities, and explicitly scopes any unsupported subsystem.

No full synchronization implementation begins before Gates 1–3 pass. Gate 4 is mandatory if mixed-episode servers are in scope.

## 8. Current status

- The old `CustomSync` and `CustomSyncProbe` resources are retired/reference-only and must remain unchanged.
- Existing TBOGT-oriented documents are historical research inputs, not the acceptance specification for the new system.
- The previous probe is not reused as the new compatibility test harness.
- No replacement synchronization code has been implemented in this phase.
- The first implementation deliverable should be a new, isolated compatibility probe whose API names and callback signatures are verified against current GTA Connected documentation before coding.

## 9. Official references

- https://wiki.gtaconnected.com/Resources/GTAIV/Episodes
- https://wiki.gtaconnected.com/gta.ivEpisode
- https://wiki.gtaconnected.com/NetworkEvents
- https://wiki.gtaconnected.com/triggerNetworkEvent
- https://wiki.gtaconnected.com/triggerNetworkEventUnreliable
- https://wiki.gtaconnected.com/element.position
- https://wiki.gtaconnected.com/physical.velocity
- https://wiki.gtaconnected.com/ped.vehicle
- https://wiki.gtaconnected.com/vehicle.getOccupants
- https://wiki.gtaconnected.com/element.syncer
- https://wiki.gtaconnected.com/element.setSyncer
- https://wiki.gtaconnected.com/OnAddIVNetworkEvent
- https://wiki.gtaconnected.com/NativeMultiplayer

# GTA Connected API Compatibility Research

**Status:** Research findings — no runtime implementation
**Target:** GTA Connected, GTA IV: The Ballad of Gay Tony (TBOGT)
**Working branch:** `docs/customsync-tbogt-sync-plan`

## 1. Purpose

This document records API-level findings that affect the CustomSync-TBOGT architecture. It supplements the architecture, protocol, and implementation roadmap. Documentation claims are not treated as proof of behavior in the exact installed GTA Connected build; every critical dependency still requires a runtime probe.

## 2. Episode configuration

GTA Connected documents these GTA IV episode IDs:

| ID | Episode |
|---:|---|
| 0 | Main Story |
| 1 | The Lost and Damned |
| 2 | The Ballad of Gay Tony |
| -1 | Any IV episode; elements are instanced per episode |

For the first implementation target, configure `iv_episode=2`. Do not use `-1` as a shortcut for TBOGT-only compatibility testing. The `-1` mode changes the test conditions by allowing players in different episodes.

Source: https://wiki.gtaconnected.com/Resources/GTAIV/Episodes

## 3. Custom network event transport

The current GTA Connected documentation explicitly states that both:

- `triggerNetworkEvent`
- `triggerNetworkEventUnreliable`

send network events **reliably and in order**.

Therefore:
- The word `Unreliable` in the function name is not evidence of unreliable delivery.
- Do not design snapshots on the assumption that this function avoids reliable ordered delivery or head-of-line blocking.
- Do not assume the two functions have identical internal implementations either; the documentation alone cannot establish that.
- Verify the installed server/client version and, if possible, inspect the relevant implementation or run controlled delay/loss/backlog tests.
- Until verified, coalesce replaceable state before sending and keep critical event traffic separate at the application layer. This cannot remove packets already queued inside the transport.

Sources:
- https://wiki.gtaconnected.com/triggerNetworkEvent
- https://wiki.gtaconnected.com/triggerNetworkEventUnreliable
- https://wiki.gtaconnected.com/NetworkEvents

The documented network-event argument types are bool, integer, float, string, arrays, Vec2, Vec3, and server-created elements. The protocol must not assume arbitrary JavaScript objects can be serialized. A compact positional/array representation may be necessary.

## 4. Vehicle entry and exit events and occupancy properties

The documentation exposes multiple event stages, but event availability and property availability must be considered separately.

| API | Side | GTA IV compatibility shown? | Design use |
|---|---|---|---|
| `OnPedEnteringVehicle` | Client | Unspecified | Optional transition hint; runtime probe |
| `OnPedEnteredVehicle` | Client | Unspecified | Optional completion hint; runtime probe |
| `OnPedExitingVehicle` | Client | Unspecified | Optional transition hint; runtime probe |
| `OnPedExitedVehicle` | Client | Unspecified | Optional completion hint; runtime probe |
| `onPedEnterVehicle` | Server and client | Unspecified | Early transition hint; not proof of successful seating |
| `onPedExitVehicle` | Server and client | Legacy compatibility display lists GTA III, VC, SA, but not IV | Do not depend on it for TBOGT without a successful runtime probe |
| `ped.vehicle` | Server and client | GTA IV icon explicitly shown | Primary documented occupancy source; returns current vehicle handle |
| `ped.isEnteringVehicle` | Server and client | GTA IV icon explicitly shown | Transition-state observation |
| `ped.isExitingVehicle` | Server and client | Unspecified | Optional transition-state observation; runtime probe |
| `ped.seat` | Server and client | Unspecified | Seat identity only after runtime verification |

The legacy `onPedEnterVehicle` event is documented as firing at the earliest stage of vehicle entry, and it can fire even if the entry is subsequently blocked. Its page does not show a GTA IV compatibility icon, but it also does not explicitly state that GTA IV is unsupported. The correct classification is **compatibility unspecified**, not unsupported.

The legacy `onPedExitVehicle` page displays GTA III, Vice City, and San Andreas compatibility icons, with no GTA IV icon. Treat it as unverified for GTA IV/TBOGT.

The newer client-only events describe entering/entered/exiting/exited stages but provide no compatibility declaration. Their presence in the event index is not proof that they fire in GTA IV/TBOGT.

Crucially, `ped.vehicle` is a shared, read-only property and its documentation explicitly displays GTA IV compatibility. It returns the vehicle a ped is currently in/on. `ped.isEnteringVehicle` is also a shared property with GTA IV compatibility displayed. These are better candidates for establishing current occupancy than event callbacks alone.

Design consequence:
- Use `ped.vehicle` as the primary candidate for confirmed current occupancy, subject to runtime validation in the target TBOGT build.
- Probe `ped.seat` independently; do not assume its compatibility from `ped.vehicle`.
- Use `ped.isEnteringVehicle` and any verified event callbacks as transition hints, not as final seat confirmation.
- Poll and reconcile occupancy on the server where these shared properties are readable.
- If `ped.vehicle` is unavailable or unreliable in the exact server build, fall back to client-reported observations with explicit weaker trust and periodic reconciliation.
- Do not grant vehicle ownership merely because an enter-start event fired.
- Reconcile delayed or conflicting reports with transition IDs, current observed occupancy, and timeouts.

Sources:
- https://wiki.gtaconnected.com/OnPedEnteringVehicle
- https://wiki.gtaconnected.com/OnPedEnteredVehicle
- https://wiki.gtaconnected.com/OnPedExitingVehicle
- https://wiki.gtaconnected.com/OnPedExitedVehicle
- https://wiki.gtaconnected.com/OnPedEnterVehicle
- https://wiki.gtaconnected.com/OnPedExitVehicle
- https://wiki.gtaconnected.com/ped.vehicle
- https://wiki.gtaconnected.com/ped.isEnteringVehicle
- https://wiki.gtaconnected.com/ped.isExitingVehicle
- https://wiki.gtaconnected.com/ped.seat
- https://wiki.gtaconnected.com/Client/Events

## 5. Occupant enumeration and built-in entity syncer

The server function inventory and API pages expose a built-in entity synchronization authority model.

### Occupancy enumeration

`vehicle.getOccupants()` is documented as a shared method available on server and client. Its page explicitly displays GTA IV compatibility and returns an indexed array of ped handles in the vehicle. This is a stronger candidate for authoritative occupancy enumeration than relying only on client event reports.

`vehicle.getOccupant(seatId)` is documented as client-only, so it must not be used as a server-side dependency.

Sources:
- https://wiki.gtaconnected.com/vehicle.getOccupants
- https://wiki.gtaconnected.com/vehicle.getOccupant

### Built-in syncer authority

The shared `element.syncer` property returns the client responsible for synchronizing an element. The documentation says only the server can set it; clients can only read it. The server-side `element.setSyncer(clientId, forced)` method explicitly assigns the syncer.

The `setSyncer` documentation contains a significant vehicle-specific warning: assigning a vehicle's syncer to someone other than its driver is not recommended because the vehicle may become very laggy, as driver updates are relayed through the syncer first.

This suggests the platform already has a native entity syncer mechanism that may overlap with the proposed custom vehicle ownership manager. Before designing a separate election/authority system:
- Probe `vehicle.syncer`, `vehicle.isSyncer`, and server-side `vehicle.setSyncer` in TBOGT.
- Determine whether built-in syncer state is already responsible for the vehicle movement stream being observed.
- Keep the driver as syncer when that is the platform's required model.
- Distinguish platform syncer (who transmits native element synchronization) from application-level authority (who may submit custom protocol messages).
- Do not call `setSyncer` from the custom resource until its interaction with NativeMP/custom sync and existing resources is understood.
- Do not force a syncer reassignment merely to make a custom ownership model look authoritative.

The application may still need ownership epochs for its own custom messages, but those epochs must not silently fight GTA Connected's native syncer assignment.

Sources:
- https://wiki.gtaconnected.com/element.syncer
- https://wiki.gtaconnected.com/element.isSyncer
- https://wiki.gtaconnected.com/element.setSyncer

## 5. Server-side game-state limitations

A community GTA Connected synchronization project states that most scripting functions and properties familiar to scripters do not exist server-side, and that network handlers are used to provide client/server synchronization callbacks.

This is not a complete official API specification, but it is a strong warning against assuming that the server can directly inspect or manipulate every GTA IV player, ped, vehicle, physics, collision, or weapon property.

Architecture consequence:
- Server authority is immediately feasible for protocol/session state, sequence acceptance, ownership epochs, rate limits, and transition arbitration.
- Server authority over actual game-world position, vehicle physics, line-of-sight, and hit geometry remains unproven.
- Each required property/native must be checked against the server API, not inferred from the client API.
- If server-side combat validation is unavailable, any client-assisted hit validation must be explicitly treated as a weaker trust model.
- Do not claim full authoritative rollback, hit detection, or deterministic prediction without the required APIs.

Reference:
- https://github.com/VortrexFTW/gtac_sync

## 6. GTA IV native damage event path

GTA Connected documents the GTA IV network event type `3` as `WEAPON_DAMAGE_EVENT`. The `OnAddIVNetworkEvent` event is documented for GTA IV and is available on both server and client. Its callback exposes the sending client, event type, client name, and two integer data fields; it is cancellable.

The Native Multiplayer documentation makes a key distinction:
- NativeMP enabled: Rockstar's native multiplayer sync is passed through the server.
- NativeMP disabled: GTA Connected uses its custom sync and tracks elements server-side, but some internal GTA IV events are not automatically synchronized. The documentation specifically gives player damage as an example and says a resource must handle the missing event synchronization.

This is directly relevant to the observed combat mismatch when NativeMP is disabled. It is a documented platform limitation, not proof that the current resource handles the event correctly.

Required investigation:
- Inspect the exact documented/official damage-sync example when accessible, or reconstruct its behavior only from verified event documentation and controlled tests.
- Capture the full `OnAddIVNetworkEvent` callback values for `WEAPON_DAMAGE_EVENT` in TBOGT.
- Determine what `Data1` and `Data2` represent for this event; do not guess their encoding.
- Establish whether the event reports a damage attempt, accepted damage, target identity, weapon, or other data, and whether it can be safely relayed/replayed.
- Test cancellation and duplicate handling.
- Verify whether the native event carries enough information to validate hits or merely to propagate damage already decided by a client.
- Compare behavior with NativeMP enabled and disabled, changing no other configuration at the same time.

Do not equate damage-event replication with lag compensation. This path may repair cross-client damage consistency, but historical hit validation and fairness under asymmetric latency remain separate capabilities.

Sources:
- https://wiki.gtaconnected.com/OnAddIVNetworkEvent
- https://wiki.gtaconnected.com/Resources/GTAIV/Events
- https://wiki.gtaconnected.com/NativeMultiplayer

## 6. TBOGT game-mode identifiers

GTA Connected's documented GTA IV game-mode list includes TBOGT-specific modes:
- 26 — Deathmatch
- 27 — Team Deathmatch
- 28 — Races
- 29 — GTA Races
- 16 — Freemode (all episodes)
- 8 — Party Mode (all episodes)

For a scriptable sandbox/freemode resource, confirm the server's intended `iv_gamemode` value and exact startup configuration. Do not confuse `iv_episode=2` with the game-mode setting.

Source: https://wiki.gtaconnected.com/Resources/GTAIV/GameModes

## 7. Required compatibility probes

Before synchronization implementation, create a minimal resource that reports, without throwing:

1. GTA Connected server and client version/build.
2. Configured `iv_episode` and active client episode where exposed.
3. Whether the resource starts and stops cleanly in TBOGT.
4. Whether each candidate client and server vehicle event fires, including callback argument count/types.
5. Whether player and vehicle properties required by the protocol exist on each side.
6. Whether position, rotation, velocity, health, engine state, occupant/seat data, collision/raycast, and damage APIs are readable/writable on the server and client independently.
7. Whether both network event functions can complete a small round trip and how they behave under controlled message load.
8. Whether server-side event handling can identify the sending client reliably.

Record each capability as:
- **Documented:** listed in current API documentation.
- **Runtime verified:** observed working in the exact target build and episode.
- **Unsupported:** explicitly unavailable or fails a controlled probe.
- **Unknown:** not yet tested.

A documented API with no episode compatibility entry is not automatically TBOGT-verified.

## 8. Sources and confidence

| Finding | Evidence level | Remaining uncertainty |
|---|---|---|
| TBOGT episode ID is 2 | Official GTA Connected documentation | Confirm exact server config in target environment |
| Both custom network event functions are documented reliable and ordered | Official GTA Connected documentation | Internal implementation differences and queue behavior |
| Client has distinct enter/entered and exit/exited events | Official GTA Connected documentation | Exact event behavior in installed TBOGT client |
| Server has early enter and exit events | Official GTA Connected documentation | Episode-specific firing and actual seat-state reliability |
| Most familiar scripting functions/properties may be absent server-side | Community GTA Connected sync project | Exact list of server-side capabilities |
| Server can fully validate combat geometry | Not established | Requires server API inventory and runtime probe |




### Runtime observation — client vehicle model lookup

A TBOGT client probe returned the following for a handle classified as `ELEMENT_VEHICLE`:

```text
vehicle[27].type = 142
vehicle[27].isType(ELEMENT_VEHICLE) = true
vehicle[27].model = undefined
vehicle[27].native.getCarModel = -956048545
```

The native call therefore returned a numeric model hash for at least one actual vehicle handle in the tested client session. Interpreting the 32-bit bit pattern as unsigned gives `0xC703DB5F`. The probe should preserve the raw return value for diagnostics and may normalize it with an unsigned 32-bit conversion for internal comparisons.

This is **runtime-verified for one observed handle**, not yet proof that every vehicle class/handle is accepted or that the model remains stable across repeated scans. The log also confirms that `natives.getVehicleFromNetworkId` is exposed as a function; it does not yet verify a valid network-ID lookup.

One scan reported `getVehicles() = []`, while a later scan included at least 28 indexed vehicles. These are separate observations and do not establish why the list was empty in the first scan. Capture resource-start timing, player spawn state, and a later manual scan before assigning a cause.

The same log reported `OnAddIVNetworkEvent` type 5, `GAME_CLOCK_AND_WEATHER_EVENT`; this is not the type-3 `WEAPON_DAMAGE_EVENT` needed for combat investigation.

## 10. Local vehicle handles, model hashes, and GTA IV network IDs

The GTA Connected GTA IV client-native reference documents:

| Native | Signature | Documented return | Probe status |
|---|---|---|---|
| `natives.getCarModel(vehicle)` | `getCarModel(Vehicle vehicle)` | `uint` model hash | Added to CustomSyncProbe; TBOGT runtime result pending |
| `natives.getVehicleFromNetworkId(netid)` | `getVehicleFromNetworkId(int netid)` | `Vehicle` handle | Probe checks function availability only; behavior pending |

Sources:
- https://wiki.gtaconnected.com/Client/Natives/IV
- https://wiki.gtaconnected.com/Client/Natives/IV/All

The current client probe has reported local player and vehicle wrappers with `id = -1`, and the `vehicle.model` property is undefined in that scan. This does not establish that every such game-world entity is permanently local-only; it establishes only that these wrappers did not expose a usable GTA Connected element ID or model property in that observation.

Design and test implications:
- Call `natives.getCarModel(vehicle)` against the actual handles returned by `getVehicles()`, with per-handle exception handling. Record the raw return value; do not silently coerce it.
- Compare repeated scans of the same observable vehicle to determine whether the returned model hash remains stable.
- Check whether `natives.getVehicleFromNetworkId` exists, but do not call it with guessed IDs. A valid network ID must come from a documented/observed source.
- Do not assume a GTA IV native network ID is interchangeable with a GTA Connected `element.id`, a local script handle, or an application-level `syncId`.
- If application-level IDs are needed, allocate them server-side and map them to local handles separately on each client. Never transmit a local handle as a cross-client identity.
- Ambient traffic should remain outside synchronization until an explicit promotion/ownership policy selects a vehicle. Remote-created or remotely tracked vehicles must be tagged locally and excluded from ambient discovery to prevent feedback loops.

The native signatures are documented, but neither native's behavior on the exact client 1.10.2 / server 1.7.3 / TBOGT episode 2 setup is yet runtime-verified.

## 9. Target build baseline — 2026-12-21

The user reports the following installed environment:

| Component | Version | Evidence |
|---|---|---|
| GTA Connected client | Latest available; official downloads page currently lists 1.10.2 | User report + official downloads page |
| GTA Connected server | 1.7.3 | User report + official downloads page |
| Network protocol version | 29 | Official network-version compatibility table groups client 1.10.2 and server 1.7.3 under Network Version 29 |
| GTA IV episode | TBOGT (expected `iv_episode=2`) | User's target; must still verify server configuration |

The official downloads page currently lists client 1.10.2 and server 1.7.3. The network-version table lists both versions under Network Version 29, so the reported client/server pair is documented as sharing a network version. This establishes protocol-version alignment, not proof that every scripting API or TBOGT resource is compatible.

Sources:
- https://gtaconnected.com/downloads/
- https://gtaconnected.com/networkVersions/

### Correction: `vehicle.getOccupants()` compatibility evidence

The current `vehicle.getOccupants` API page describes the method as shared between server and client and says it returns an indexed array of ped handles. However, the current page's Compatibility section explicitly says there is no compatibility information. Earlier wording in this document that described the page as explicitly displaying GTA IV compatibility was incorrect and is superseded by this correction.

Treat `vehicle.getOccupants()` as **documented shared API, GTA IV/TBOGT runtime compatibility unknown**. It remains a high-priority runtime probe candidate, not a confirmed TBOGT dependency.

Source:
- https://wiki.gtaconnected.com/vehicle.getOccupants

### Updated probe baseline

The compatibility probe should identify the runtime as client 1.10.2 (or log the actual client build if the user's "latest" installation differs), server 1.7.3, network version 29, and TBOGT episode 2. It must separately test:
- server-side and client-side `vehicle.getOccupants()`;
- `ped.vehicle` and `ped.isEnteringVehicle`;
- `vehicle.syncer`, `vehicle.isSyncer`, and server-side `vehicle.setSyncer`;
- `OnAddIVNetworkEvent` and the type-3 damage event callback values;
- custom event round trips using both event functions.

Do not treat matching network version 29 as a substitute for these runtime checks.


### Correction: `ped.vehicle` compatibility evidence

The current `ped.vehicle` page identifies the property as shared between server and client and describes its return value, but its page header does not display a GTA IV compatibility icon and its Compatibility section says there is no compatibility information. Earlier wording that called this explicitly GTA IV-compatible was incorrect and is superseded.

By contrast, the current `ped.isEnteringVehicle` page header does display the GTA IV icon, although its Compatibility section also says no additional compatibility information is available. Preserve that distinction:
- `ped.vehicle`: shared API; GTA IV/TBOGT compatibility unknown pending runtime probe.
- `ped.isEnteringVehicle`: shared API; GTA IV support is indicated by the page's game icon, but TBOGT behavior still needs runtime verification.
- `vehicle.getOccupants()`: shared API; no GTA IV compatibility icon / no compatibility declaration; runtime status unknown.

Sources:
- https://wiki.gtaconnected.com/ped.vehicle
- https://wiki.gtaconnected.com/ped.isEnteringVehicle
- https://wiki.gtaconnected.com/vehicle.getOccupants

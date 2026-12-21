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

## 4. Vehicle entry and exit events

The documentation exposes several event names and stages, but **the legacy enter/exit events are not documented as GTA IV-compatible**.

| Side | Event | Documented meaning | TBOGT status from docs |
|---|---|---|---|
| Client | `OnPedEnteringVehicle` | Ped starts entering | Unknown; no compatibility declaration |
| Client | `OnPedEnteredVehicle` | Ped finished entering | Unknown; no compatibility declaration |
| Client | `OnPedExitingVehicle` | Ped starts exiting | Unknown; no compatibility declaration |
| Client | `OnPedExitedVehicle` | Ped finished exiting | Unknown; no compatibility declaration |
| Server/client legacy | `OnPedEnterVehicle` | Early entry stage; can fire even if entry is later blocked | Documentation compatibility icons list GTA III, VC, SA, but not IV |
| Server/client legacy | `OnPedExitVehicle` | Exit transition; timing depends on whether exit is blocked | Documentation compatibility icons list GTA III, VC, SA, but not IV |

The legacy `OnPedEnterVehicle` and `OnPedExitVehicle` pages explicitly show compatibility icons for GTA III, Vice City, and San Andreas, with no GTA IV icon. That is consistent with the runtime errors previously observed when CustomSync attempted to bind these event names in GTA IV. They must be treated as **unsupported for TBOGT unless a target-build probe proves otherwise**.

The newer client-only event pages describe entering/entered/exiting/exited stages, but provide no compatibility declaration. Their existence in the documentation is not proof that they fire in GTA IV/TBOGT. They remain unknown and require runtime testing.

The legacy server entry event includes a seat argument and can fire even if the entry occurrence is later blocked. It therefore cannot be treated as proof that the player became seated. The newer client event callbacks do not include a seat argument.

Design consequence:
- Do not depend on legacy `OnPedEnterVehicle` / `OnPedExitVehicle` in the TBOGT implementation.
- Probe each newer client event in the exact target client build.
- Independently test whether player/vehicle occupancy properties can be polled on the client and server.
- If no reliable event exists, use bounded state polling and explicit transition reconciliation rather than an assumed callback.
- Do not grant vehicle ownership merely because an enter-start event fired.
- Never treat a client event alone as an authoritative seat assignment.

Sources:
- https://wiki.gtaconnected.com/OnPedEnteringVehicle
- https://wiki.gtaconnected.com/OnPedEnteredVehicle
- https://wiki.gtaconnected.com/OnPedExitingVehicle
- https://wiki.gtaconnected.com/OnPedExitedVehicle
- https://wiki.gtaconnected.com/OnPedEnterVehicle
- https://wiki.gtaconnected.com/OnPedExitVehicle
- https://wiki.gtaconnected.com/Client/Events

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

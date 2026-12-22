# Custom Sync Compatibility Probe

**Status:** Phase 1 transport probe  
**Purpose:** Verify client-to-server custom network events and server-to-all-clients relay in a controlled GTA IV session.

This is a new, isolated resource. It does not depend on or modify the retired `CustomSync` or `CustomSyncProbe` resources.

## What it tests

- Client sends a custom network event to the server.
- Server receives the documented `Client` callback argument and payload.
- Server reads the sender's documented `client.index` and `client.name` properties.
- Server broadcasts a relay to all connected clients using a null target.
- Every connected client logs the sender identity and original payload it receives.
- The client includes its documented `gta.ivEpisode` value in the payload.

## What it does not test

- Player or vehicle entity synchronization.
- Occupancy, seats, syncer ownership, physics, or native GTA network events.
- Event loss under load, queue behavior, or transport performance.
- Mixed-episode isolation.
- Nucleus Co-op compatibility or multiple-instance networking itself.

A successful relay is evidence for this exact transport path in the tested build and episode only. It is not proof that entity synchronization works.

## Test procedure

1. Start the GTA Connected server with the same single-episode configuration used by both clients.
2. Load this resource on the server and clients.
3. Launch two game clients and connect both to the same server.
4. In client A, enter `/synccompat A` in chat.
5. In client B, enter `/synccompat B` in chat.
6. Capture the server log and both client logs.
7. Repeat in reverse order, then repeat after reconnecting both clients.

Expected evidence for each request:

- Server: one `REQUEST` line with sender index/name, label, episode, and sequence.
- Server: one `RELAY_BROADCAST` line.
- Client A and client B: a `RELAY_RECEIVED` line for each broadcast, including the original sender identity and payload.

If either client does not receive a relay, preserve all three logs and record which client sent the request. Do not infer the cause before isolating connectivity, resource loading, and event delivery.

## Command

`/synccompat <client-label>`

Use distinct short labels such as `A` and `B`. The sequence counter is local to each resource instance and starts at 1.

## Verified API references

- `addNetworkHandler`: https://wiki.gtaconnected.com/addNetworkHandler
- `triggerNetworkEvent`: https://wiki.gtaconnected.com/triggerNetworkEvent
- `addCommandHandler`: https://wiki.gtaconnected.com/addCommandHandler
- `client.index`: https://wiki.gtaconnected.com/client.index
- `client.name`: https://wiki.gtaconnected.com/client.name
- `gta.ivEpisode`: https://wiki.gtaconnected.com/gta.ivEpisode

The API references establish documented signatures, not GTA IV episode-level runtime compatibility. Runtime results must be recorded separately.

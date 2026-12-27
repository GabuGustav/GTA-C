# CustomSync — Active Development

> **Status: Active development / experimental. Not production-ready.**

CustomSync is the main resource for the project's custom player and vehicle synchronization work. It is being reactivated as the coordination layer for a rebuilt synchronization system, working alongside a dedicated synchronization module.

The previous implementation is preserved as the starting point for investigation. Its behavior is not considered reliable across all GTA IV episodes, and its existing networking, entity-state, ownership, and lifecycle assumptions must be revalidated before deployment.

## Responsibilities

CustomSync is intended to coordinate:

- Client state sampling and snapshot submission.
- Server-side validation and authoritative state handling.
- Distribution of relevant state to connected clients.
- Remote entity presentation, interpolation, and bounded extrapolation.
- Synchronization lifecycle and recovery.
- Diagnostics for timing, stale state, corrections, and compatibility.

The dedicated Sync Module will provide additional synchronization services and verified functionality. Its exact public interface and division of responsibilities will be documented before implementation; do not invent or assume GTA Connected APIs.

## Development rules

- Treat the server as authoritative for shared state and consequential transitions.
- Keep local input responsive; do not make local movement wait for a network round trip.
- Separate replaceable state snapshots from critical lifecycle events.
- Bound snapshot history, queues, extrapolation, and stale-state lifetimes.
- Validate message shape, sender, sequence, timestamps, and ownership before accepting state.
- Coordinate custom ownership with GTA Connected's built-in entity syncer; do not compete with it blindly.
- Verify every GTA Connected function, event, property, and native against documentation and runtime tests. Do not invent APIs.
- Test GTA IV main story, TLAD, and TBOGT independently. A successful test in one episode is not proof of support in another.
- Keep compatibility probes isolated from production synchronization code.

## Known limitations

- The previous implementation has not established reliable compatibility across all GTA IV episodes.
- Existing player/vehicle snapshot and relay behavior requires review and runtime validation.
- Ownership, occupancy, entity lifecycle, and recovery behavior must be proven in the target runtime.
- The old implementation must not be treated as a finished replacement for GTA Connected's native synchronization.

## Current architecture plan

- `docs/customsync-unified-engine-plan.md` — unified native engine, shared resource API, state machine, entity profiles, authority, interest management, event notifications, implementation phases, and verification gates.

## Related resources and research

- `CustomSyncCompatProbe` — isolated custom-network-event transport probe.
- `CustomSyncProbe` — historical diagnostics; not the active validation harness.
- `docs/custom-sync-episode-compatibility-plan.md` — episode compatibility test plan.
- `docs/synchronization-architecture.md` — synchronization architecture proposal.
- `docs/network-protocol.md` — proposed network protocol.

CustomSync is active for development again, but deployment should wait until the relevant compatibility and synchronization tests pass.

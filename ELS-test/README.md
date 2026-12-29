# ELS-test: EntityCore vehicle-condition restore test

This change connects the ELS-test F4 recall flow to EntityCore's revisioned vehicle-condition restore API.

## Requirements

- Build and load an EntityCore module containing:
  - `begin_vehicle_condition_restore(vehicle_key)`
  - `complete_vehicle_condition_restore(vehicle_key, restore_revision, succeeded)`
- Restart the GTA Connected server after replacing the module DLL.
- Use the updated ELS-test resource from this branch.

An older EntityCore DLL is rejected with a clear recall message rather than attempting the restore.

## Test procedure

1. Start ELS-test and spawn an owned ELS vehicle.
2. Ensure the identity-storage probe has assigned the player key and the vehicle condition record has been created.
3. Damage the vehicle enough to produce non-default body, engine, or tank health.
4. Move more than 100 metres away.
5. Press F4 to recall the existing vehicle.
6. Check the server log for `[ELS Restore] SUCCESS` and the client for `Saved vehicle damage restored and verified.`.
7. Repeat with a different amount of damage and verify the restored values change accordingly.

The server begins an EntityCore restore transaction before moving the vehicle. It sends the saved health values to the vehicle's current syncer, and the client applies the existing verified GTA IV health setters, reads the values back, and reports them. The server accepts the result only from the current syncer and only when the values match the saved snapshot. A five-second timeout releases the EntityCore lock as a failed attempt.

## Scope and limitations

- The existing vehicle element is moved; it is not repaired, replaced, or respawned.
- Body, engine, and petrol-tank health are restored and read-back verified.
- Damaged-door counts remain stored, but this adapter does not restore door damage because the current ELS damage code only verifies a door-damage reader, not a matching setter.
- Visible dents/deformation are not restored.
- EntityCore condition records are in-memory; persistence across a server/module restart remains the resource/database layer's responsibility.

## Automated checks

Run:

```sh
node --check ELS-test/client/damage.js
node --check ELS-test/server/server.js
node ELS-test/tests/damage_mock.test.js
```

The mock test covers health setter/readback success and rejects application on a client that is not the vehicle's current syncer. A live GTA Connected test is still required to verify network delivery and native behavior in-game.

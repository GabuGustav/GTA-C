"use strict";

let playerSpawnedCars = {};
let vehicleStages = {};   // { [vehicleId]: stage }
let playerKeysByClient = {};
let vehicleKeysByClient = {}; // client index -> condition key
let vehicleConditionKeysById = {}; // live vehicle element ID -> condition key
let vehicleOwnerById = {}; // live vehicle element ID -> owning client object
let vehicleRecoveryTriggered = {};
let expectedVehicleDestroy = {}; // element IDs destroyed by ELS lifecycle, not vehicle total-loss events
let vehicleRestorePending = {}; // vehicle ID -> revisioned EntityCore restore transaction

const DEFAULT_SPAWN_POS = new Vec3(102.0, 850.0, 15.0);
const DEFAULT_SKIN = 0;

// EntityCore is loaded by the server as a native module before resources start.
const entityCore = module.entitycore;
const entityCoreAvailable = !!entityCore && entityCore.ready();

if (entityCoreAvailable) {
    console.log("[ELS EntityCore] Connected to EntityCore API v" + entityCore.api_version());
} else {
    console.log("[ELS EntityCore] ERROR: module.entitycore is unavailable or not ready.");
}

function discoverVehicle(vehicle, source) {
    if (!entityCoreAvailable || !vehicle) return;

    let vehicleId = vehicle.id;
    let result = entityCore.discover_entity(vehicleId, "vehicle");

    console.log("[ELS EntityCore] " + source +
        " | vehicle=" + vehicleId +
        " | model=" + (vehicle.name || "unknown") +
        " | result=" + result);
}

// Reconcile vehicles that already exist when ELS-test starts.
function discoverExistingVehicles() {
    if (!entityCoreAvailable) return;

    let vehicles = getElementsByType(ELEMENT_VEHICLE);
    let discovered = 0;

    for (let vehicle of vehicles) {
        discoverVehicle(vehicle, "startup discovery");
        discovered++;
    }

    console.log("[ELS EntityCore] Startup scan complete | vehicles=" + discovered +
        " | registry_count=" + entityCore.entity_count());
}

discoverExistingVehicles();

// Keep the registry aligned with the server's actual element lifecycle.
addEventHandler("OnElementDestroy", function(event, element) {
    if (!element || !element.isType(ELEMENT_VEHICLE)) return;

    let vehicleId = element.id;
    let expected = expectedVehicleDestroy[vehicleId] === true;
    delete expectedVehicleDestroy[vehicleId];

    if (entityCoreAvailable) {
        entityCore.unregister_entity(vehicleId);
        if (!expected) {
            for (let index in playerSpawnedCars) {
                if (playerSpawnedCars[index] === vehicleId && vehicleKeysByClient[index]) {
                    entityCore.set_vehicle_condition_status(vehicleKeysByClient[index], "total_loss");
                    console.log("[ELS Damage] Unexpected destruction marked total_loss | vehicle=" + vehicleId);
                }
            }
        }
    }

    delete vehicleConditionKeysById[vehicleId];
    delete vehicleOwnerById[vehicleId];
    console.log("[ELS EntityCore] vehicle destroyed | vehicle=" + vehicleId +
        " | expected_cleanup=" + expected);
});


function ensurePlayerSpawned(client, customPos, customHeading) {
    if (client.player) return client.player;
    let pos = customPos || DEFAULT_SPAWN_POS;
    let heading = customHeading || 0.0;
    if (typeof spawnPlayer === "function") {
        spawnPlayer(client, pos, heading, DEFAULT_SKIN);
    } else if (typeof client.spawnPlayer === "function") {
        client.spawnPlayer(pos, heading, DEFAULT_SKIN);
    }
    return client.player;
}

addEventHandler("OnPlayerJoined", function(event, client) {
    setTimeout(function() {
        ensurePlayerSpawned(client);
        // Cars sync by themselves; the new player only needs the lights that are on
        for (let id in vehicleStages) {
            triggerNetworkEvent("els:syncStage", client, Number(id), vehicleStages[id]);
        }
    }, 1000);
});

function destroyById(vehicleId) {
    if (vehicleId === undefined || vehicleId < 0) return;
    try {
        let car = getElementFromId(vehicleId);
        if (car) {
            expectedVehicleDestroy[vehicleId] = true;
            destroyElement(car);
        }
    } catch (e) {
        console.log("[ELS Server] Could not remove element " + vehicleId + ": " + e);
    }
    delete vehicleStages[vehicleId];
}


function ensureVehicleCondition(clientIndex, modelName) {
    if (!entityCoreAvailable || typeof entityCore.create_vehicle_condition !== "function") return null;
    let ownerKey = playerKeysByClient[clientIndex];
    let vehicleId = playerSpawnedCars[clientIndex];
    if (!ownerKey || vehicleId === undefined) return null;
    if (vehicleKeysByClient[clientIndex]) return vehicleKeysByClient[clientIndex];
    let vehicleKey = entityCore.generate_key();
    if (!entityCore.create_vehicle_condition(vehicleKey, ownerKey, modelName)) return null;
    vehicleKeysByClient[clientIndex] = vehicleKey;
    vehicleConditionKeysById[vehicleId] = vehicleKey;
    let entity = entityCore.get_entity(vehicleId);
    if (entity && entity.entity_key) entityCore.set_entity_owner(entity.entity_key, ownerKey);
    entityCore.set_metadata(vehicleId, "els_test", "vehicle_key", vehicleKey);
    console.log("[ELS Damage] Condition record created | vehicle=" + vehicleId + " | vehicle_key=" + vehicleKey);
    return vehicleKey;
}
function cleanupPlayerVehicles(clientIndex) {
    let vehicleId = playerSpawnedCars[clientIndex];
    destroyById(vehicleId);
    delete playerSpawnedCars[clientIndex];
    if (vehicleId !== undefined) {
        delete vehicleConditionKeysById[vehicleId];
        delete vehicleOwnerById[vehicleId];
        delete vehicleRecoveryTriggered[vehicleId];
    }
    delete vehicleKeysByClient[clientIndex];
}

function spawnPoliceCarForClient(client, modelName, clientPos, clientHeading) {
    let ped = ensurePlayerSpawned(client, clientPos, clientHeading);
    if (!ped) return;

    let entry = POLICE_CATALOG.find(item => item.model === String(modelName).toLowerCase());
    if (!entry) return;

    cleanupPlayerVehicles(client.index);

    let p = clientPos || ped.position;
    let h = (clientHeading !== undefined && clientHeading !== null) ? clientHeading : ped.heading;
    let spawnPos = new Vec3(
        p.x - Math.sin(h) * 4.0,
        p.y + Math.cos(h) * 4.0,
        p.z + 0.5
    );

    // Keep the Jenkins hash unsigned for catalogue/model-index comparisons, but pass
    // the signed 32-bit representation to gta.createVehicle (required for hashes
    // whose high bit is set, including lapd1 and lapd3).
    let unsignedHash = getModelHash(entry.model);
    let signedHash = getSignedModelHash(entry.model);
    console.log("[ELS Server] Model hash | " + entry.model +
        " | unsigned=" + unsignedHash + " | signed=" + signedHash);

    let veh = gta.createVehicle(signedHash, spawnPos);
    if (!veh) {
        console.log("[ELS Server] createVehicle failed for " + entry.model +
            " | signed_hash=" + signedHash);
        return;
    }

    try {
        veh.heading = h;
        veh.colour1 = entry.addon ? 113 : 0;
        veh.colour2 = 113;
    } catch (e) {
        console.log("[ELS Server] Could not set up " + entry.model + ": " + e);
    }
    // The driver naturally becomes the syncer. Do not force a non-driver syncer.

    playerSpawnedCars[client.index] = veh.id;
    vehicleOwnerById[veh.id] = client;
    delete vehicleRecoveryTriggered[veh.id];
    console.log("[ELS Server] " + client.name + " owns " + entry.model + " (element " + veh.id + ")");

    // This is the live M3 path: the resource supplies the real server element ID
    // to EntityCore immediately after creating the vehicle.
    discoverVehicle(veh, "ELS vehicle creation");
    ensureVehicleCondition(client.index, entry.model);

    // The owning client creates a local GTA IV native vehicle blip after the vehicle streams in.
    // This avoids replicating a Blip element, which fails in the tested client runtime.

    setTimeout(function() {
        if (client.player && getElementFromId(veh.id)) {
            client.player.warpIntoVehicle(veh, 0);
        }
    }, 500);

    triggerNetworkEvent("els:vehicleSpawned", client, veh.id, entry.model);
}

function finishVehicleConditionRestore(vehicleId, succeeded, resultMessage) {
    let pending = vehicleRestorePending[vehicleId];
    if (!pending) return false;
    delete vehicleRestorePending[vehicleId];

    let completed = entityCore.complete_vehicle_condition_restore(
        pending.vehicleKey, pending.revision, succeeded === true
    );
    if (!completed) {
        console.log("[ELS Restore] EntityCore rejected completion | vehicle=" + vehicleId +
            " | revision=" + pending.revision);
        succeeded = false;
        resultMessage = "Restore confirmation was rejected by EntityCore.";
    }

    console.log("[ELS Restore] " + (succeeded ? "SUCCESS" : "FAILED") +
        " | vehicle=" + vehicleId + " | revision=" + pending.revision +
        " | syncer=" + pending.syncerIndex +
        " | body=" + pending.snapshot.body_health +
        " | engine=" + pending.snapshot.engine_health +
        " | tank=" + pending.snapshot.tank_health);
    if (pending.requestClient) {
        triggerNetworkEvent("els:recallResult", pending.requestClient, succeeded, resultMessage);
    }
    return true;
}

addNetworkHandler("els:recallOwnedVehicle", function(client) {
    let vehicleId = playerSpawnedCars[client.index];
    let vehicle = vehicleId === undefined ? null : getElementFromId(vehicleId);
    let vehicleKey = vehicleKeysByClient[client.index];
    if (!vehicle || !vehicleKey || !client.player || !entityCoreAvailable ||
        typeof entityCore.begin_vehicle_condition_restore !== "function" ||
        typeof entityCore.complete_vehicle_condition_restore !== "function") {
        triggerNetworkEvent("els:recallResult", client, false,
            "No active vehicle, condition record, or compatible EntityCore restore API.");
        return;
    }
    if (vehicleRestorePending[vehicleId]) {
        triggerNetworkEvent("els:recallResult", client, false, "A condition restore is already pending.");
        return;
    }

    let condition = entityCore.get_vehicle_condition(vehicleKey);
    if (!condition || condition.status === "total_loss") {
        triggerNetworkEvent("els:recallResult", client, false, "Vehicle is a total loss and cannot be recalled.");
        return;
    }

    // Never write a zero/negative health component back into a GTA IV vehicle.
    // In particular, a non-positive petrol tank value can represent an already
    // ruptured tank; replaying it during recall can immediately destroy the car.
    if (condition.body_health <= 0 || condition.engine_health <= 0 ||
        condition.tank_health <= 0) {
        entityCore.set_vehicle_condition_status(vehicleKey, "total_loss");
        console.log("[ELS Damage] Recall refused: destructive saved condition | vehicle=" +
            vehicleId + " | body=" + condition.body_health +
            " | engine=" + condition.engine_health +
            " | tank=" + condition.tank_health);
        triggerNetworkEvent("els:recallResult", client, false,
            "Vehicle condition is already destructive (body, engine, or tank health <= 0).");
        return;
    }

    let a = client.player.position, b = vehicle.position;
    let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    if (dx*dx + dy*dy + dz*dz < 10000) {
        triggerNetworkEvent("els:recallResult", client, false, "Owned vehicle is already within 100 metres.");
        return;
    }

    // Lock EntityCore condition writes before moving the existing element. The
    // returned snapshot, not a new client sample, is the restore source of truth.
    let snapshot = entityCore.begin_vehicle_condition_restore(vehicleKey);
    if (!snapshot) {
        triggerNetworkEvent("els:recallResult", client, false,
            "Could not begin condition restore (missing, total-loss, or already pending).");
        return;
    }
    if (![snapshot.body_health, snapshot.engine_health, snapshot.tank_health].every(
        function(value) { return typeof value === "number" && Number.isFinite(value); })) {
        entityCore.complete_vehicle_condition_restore(vehicleKey, snapshot.restore_revision, false);
        triggerNetworkEvent("els:recallResult", client, false, "Stored vehicle health snapshot is invalid.");
        return;
    }

    let h = client.player.heading;
    vehicle.position = new Vec3(a.x - Math.sin(h)*5.0, a.y + Math.cos(h)*5.0, a.z + 0.5);
    vehicle.heading = h;

    let pending = {
        vehicleKey: vehicleKey,
        revision: snapshot.restore_revision,
        snapshot: snapshot,
        requestClient: client,
        syncerIndex: -1
    };
    vehicleRestorePending[vehicleId] = pending;

    // Allow the vehicle to stream at its recalled position before applying
    // GTA IV health natives on its actual current syncer.
    setTimeout(function() {
        if (vehicleRestorePending[vehicleId] !== pending) return;
        let currentVehicle = getElementFromId(vehicleId);
        let syncer = currentVehicle && currentVehicle.syncer;
        if (!currentVehicle || !syncer) {
            finishVehicleConditionRestore(vehicleId, false,
                "Vehicle moved, but no current syncer was available to restore its condition.");
            return;
        }
        pending.syncerIndex = syncer.index;
        triggerNetworkEvent("els:applyVehicleConditionRestore", syncer,
            vehicleId, pending.revision,
            snapshot.body_health, snapshot.engine_health, snapshot.tank_health);
        console.log("[ELS Restore] Sent saved health to current syncer | vehicle=" +
            vehicleId + " | revision=" + pending.revision + " | syncer=" + syncer.index);

        setTimeout(function() {
            if (vehicleRestorePending[vehicleId] === pending) {
                finishVehicleConditionRestore(vehicleId, false,
                    "Restore timed out; the saved condition remains authoritative.");
            }
        }, 5000);
    }, 300);

    console.log("[ELS Recovery] Recalled existing vehicle; condition restore requested | vehicle=" +
        vehicleId + " | revision=" + snapshot.restore_revision);
    triggerNetworkEvent("els:recallResult", client, true,
        "Vehicle recalled. Applying its saved damage state...");
});

addNetworkHandler("els:vehicleDamageRestoreResult",
    function(client, vehicleId, revision, succeeded, body, engine, tank) {
        let pending = vehicleRestorePending[vehicleId];
        let vehicle = getElementFromId(vehicleId);
        if (!pending || pending.revision !== revision || !vehicle ||
            !vehicle.syncer || vehicle.syncer.index !== client.index ||
            pending.syncerIndex !== client.index) return;

        let validReadback = [body, engine, tank].every(function(value) {
            return typeof value === "number" && Number.isFinite(value);
        });
        let matches = validReadback &&
            Math.abs(body - pending.snapshot.body_health) <= 0.5 &&
            Math.abs(engine - pending.snapshot.engine_health) <= 0.5 &&
            Math.abs(tank - pending.snapshot.tank_health) <= 0.5;

        if (succeeded === true && matches) {
            finishVehicleConditionRestore(vehicleId, true,
                "Saved vehicle damage restored and verified.");
        } else {
            finishVehicleConditionRestore(vehicleId, false,
                "Vehicle health restore failed verification; saved condition was not changed.");
        }
    }
);

addNetworkHandler("els:vehicleDamageSnapshot", function(client, vehicleId, body, engine, tank, doors) {
    let vehicle = getElementFromId(vehicleId);
    let vehicleKey = vehicleConditionKeysById[vehicleId];
    if (!vehicle || !vehicleKey || !entityCoreAvailable) return;

    // Match DBRP's authority rule: only the vehicle's current syncer may report.
    // The condition key is indexed by the server-owned vehicle element ID, so
    // any legitimate current syncer can report after a syncer handover.
    let syncer = vehicle.syncer;
    if (!syncer || syncer.index !== client.index) return;

    let values = [body, engine, tank, doors];
    if (!values.every(function(v) { return typeof v === "number" && Number.isFinite(v); })) return;
    if (body < 0 || body > 1000 || engine < -4000 || engine > 1000 ||
        tank < -4000 || tank > 1000 || doors < 0 || doors > 6 ||
        Math.floor(doors) !== doors) return;

    let previous = entityCore.get_vehicle_condition(vehicleKey);
    if (!previous || previous.status === "total_loss" || previous.restore_pending) return;

    // The current syncer is authoritative, matching DBRP's car-damage model.
    // Recall never writes health; legitimate repairs are represented only when
    // the authoritative syncer reports them during normal gameplay.
    entityCore.set_vehicle_condition_value(vehicleKey, "body_health", body);
    entityCore.set_vehicle_condition_value(vehicleKey, "engine_health", engine);
    entityCore.set_vehicle_condition_value(vehicleKey, "tank_health", tank);
    entityCore.set_vehicle_condition_value(vehicleKey, "damaged_doors", doors);
    triggerNetworkEvent("els:vehicleDamageState", null, vehicleId, body, engine, tank, doors);

    if (body !== previous.body_health || engine !== previous.engine_health ||
        tank !== previous.tank_health || doors !== previous.damaged_doors) {
        console.log("[ELS Damage] Authoritative syncer snapshot | vehicle=" + vehicleId +
            " | body=" + body + " | engine=" + engine + " | tank=" + tank +
            " | damagedDoors=" + doors + " | syncer=" + client.index);
    }

    if (engine <= 0) {
        entityCore.set_vehicle_condition_status(vehicleKey, "total_loss");
        console.log("[ELS Damage] Engine health <= 0; total loss | vehicle=" + vehicleId);
        return;
    }

    if (engine <= 250 && !vehicleRecoveryTriggered[vehicleId] && client.player) {
        vehicleRecoveryTriggered[vehicleId] = true;
        let recoveryClient = vehicleOwnerById[vehicleId] || client;
        let recoveryPlayer = recoveryClient.player || client.player;
        let p = recoveryPlayer.position, h = recoveryPlayer.heading;
        vehicle.position = new Vec3(p.x - Math.sin(h)*5.0, p.y + Math.cos(h)*5.0, p.z + 0.5);
        vehicle.heading = h;
        console.log("[ELS Recovery] Critical-damage recovery without repair | engine=" +
            engine + " | vehicle=" + vehicleId);
    } else if (engine > 250) {
        vehicleRecoveryTriggered[vehicleId] = false;
    }
});

addNetworkHandler("els:spawnVehicle", function(client, modelName, clientPos, clientHeading) {
    spawnPoliceCarForClient(client, modelName, clientPos, clientHeading);
});

addCommandHandler("v", function(command, params, client) {
    if (!client) return;
    let model = (params || "").trim();
    if (model) spawnPoliceCarForClient(client, model, null, null);
});

addNetworkHandler("els:setStage", function(client, vehicleId, stage) {
    let drivesIt = client.player && client.player.vehicle && client.player.vehicle.id === vehicleId;
    if (!drivesIt && playerSpawnedCars[client.index] !== vehicleId) return;

    vehicleStages[vehicleId] = Math.max(0, Math.min(3, Number(stage) || 0));
    triggerNetworkEvent("els:syncStage", null, vehicleId, vehicleStages[vehicleId]);
});

addEventHandler("OnPlayerQuit", function(event, client) {
    cleanupPlayerVehicles(client.index);
    delete playerKeysByClient[client.index];
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;
    for (let index in playerSpawnedCars) destroyById(playerSpawnedCars[index]);
    playerSpawnedCars = {};
});


// -----------------------------------------------------------------------------
// Account-free identity storage probe (diagnostic; not production authentication)
// -----------------------------------------------------------------------------

const IDENTITY_PROBE_STORE_PATH = "server/identity_storage_probe.json";
let identityProbeStore = {
    schemaVersion: 1,
    nextPlayerNumber: 1,
    players: {}
};
let identityProbeStoreReady = false;

function loadIdentityProbeStore() {
    const storedText = loadTextFile(IDENTITY_PROBE_STORE_PATH);

    if (storedText === null) {
        saveTextFile(IDENTITY_PROBE_STORE_PATH, JSON.stringify(identityProbeStore, null, 2));
        const verification = loadTextFile(IDENTITY_PROBE_STORE_PATH);
        if (verification === null) {
            console.log("[ELS Identity Probe] SERVER STORE CREATE/READBACK FAILED.");
            return;
        }
        try {
            const parsed = JSON.parse(verification);
            if (parsed.schemaVersion !== 1 || !parsed.players) throw new Error("invalid store shape");
            identityProbeStore = parsed;
            identityProbeStoreReady = true;
            console.log("[ELS Identity Probe] Created private server store | path=" +
                IDENTITY_PROBE_STORE_PATH);
        } catch (error) {
            console.log("[ELS Identity Probe] SERVER STORE VERIFICATION FAILED: " + error);
        }
        return;
    }

    try {
        const parsed = JSON.parse(storedText);
        if (!parsed || parsed.schemaVersion !== 1 ||
            !Number.isInteger(parsed.nextPlayerNumber) ||
            parsed.nextPlayerNumber < 1 ||
            !parsed.players || typeof parsed.players !== "object") {
            throw new Error("invalid store shape");
        }
        identityProbeStore = parsed;
        identityProbeStoreReady = true;
        console.log("[ELS Identity Probe] Loaded private server store | records=" +
            Object.keys(identityProbeStore.players).length);
    } catch (error) {
        console.log("[ELS Identity Probe] SERVER STORE INVALID; mapping disabled: " + error);
    }
}

function persistIdentityProbeStore() {
    const serialized = JSON.stringify(identityProbeStore, null, 2);
    saveTextFile(IDENTITY_PROBE_STORE_PATH, serialized);

    const verification = loadTextFile(IDENTITY_PROBE_STORE_PATH);
    if (verification === null) return false;

    try {
        const parsed = JSON.parse(verification);
        return parsed.schemaVersion === 1 &&
            parsed.nextPlayerNumber === identityProbeStore.nextPlayerNumber &&
            Object.keys(parsed.players).length === Object.keys(identityProbeStore.players).length &&
            verification === serialized;
    } catch (error) {
        console.log("[ELS Identity Probe] SERVER STORE READBACK ERROR: " + error);
        return false;
    }
}

function getOrCreateProbePlayerKey(installationToken) {
    if (!identityProbeStoreReady) return null;

    if (Object.prototype.hasOwnProperty.call(identityProbeStore.players, installationToken)) {
        return { playerKey: identityProbeStore.players[installationToken], isNew: false };
    }

    if (!entityCoreAvailable || typeof entityCore.generate_key !== "function") {
        console.log("[ELS Identity Probe] EntityCore.generate_key() is unavailable.");
        return null;
    }

    const playerKey = entityCore.generate_key();
    if (typeof playerKey !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(playerKey)) {
        console.log("[ELS Identity Probe] EntityCore returned an invalid UUID key.");
        return null;
    }

    identityProbeStore.players[installationToken] = playerKey;
    identityProbeStore.nextPlayerNumber++;

    if (!persistIdentityProbeStore()) {
        delete identityProbeStore.players[installationToken];
        identityProbeStore.nextPlayerNumber--;
        console.log("[ELS Identity Probe] Could not persist new mapping; refusing to issue key.");
        return null;
    }

    return { playerKey: playerKey, isNew: true };
}

function bindProbePlayerEntity(client, playerKey, attempt) {
    if (!entityCoreAvailable || !client) return;

    const player = client.player;
    if (!player) {
        if (attempt < 6) {
            setTimeout(function() {
                bindProbePlayerEntity(client, playerKey, attempt + 1);
            }, 500);
        } else {
            console.log("[ELS Identity Probe] Player ped did not become available for " + client.name);
        }
        return;
    }

    const discovery = entityCore.discover_entity(player.id, "player");
    const record = entityCore.get_entity(player.id);
    if (!record || !record.entity_key) {
        console.log("[ELS Identity Probe] Could not resolve player entity | id=" + player.id +
            " | discovery=" + discovery);
        return;
    }

    const assigned = entityCore.set_entity_owner(record.entity_key, playerKey);
    console.log("[ELS Identity Probe] Player entity association | id=" + player.id +
        " | entity_key=" + record.entity_key +
        " | player_key=" + playerKey +
        " | assigned=" + assigned);
}

loadIdentityProbeStore();

addNetworkHandler("els:identityStorageProbe", function(client) {
    // Client-side triggerNetworkEvent does not take the server-side target-client
    // argument. Accept the token from the first payload argument, while scanning
    // all payload arguments so older probe builds that sent a null placeholder
    // remain diagnosable instead of being rejected as malformed.
    let installationToken = null;
    for (let i = 1; i < arguments.length; i++) {
        const candidate = arguments[i];
        if (typeof candidate === "string" &&
            /^[a-z0-9-]{16,96}$/i.test(candidate)) {
            installationToken = candidate;
            break;
        }
    }

    if (installationToken === null) {
        const payloadTypes = [];
        for (let i = 1; i < arguments.length; i++) {
            payloadTypes.push(arguments[i] === null ? "null" : typeof arguments[i]);
        }
        console.log("[ELS Identity Probe] Rejected malformed token from " + client.name +
            " | payload_types=" + payloadTypes.join(","));
        return;
    }

    const mapping = getOrCreateProbePlayerKey(installationToken);
    if (!mapping) {
        console.log("[ELS Identity Probe] No mapping issued to " + client.name);
        return;
    }

    console.log("[ELS Identity Probe] " + client.name +
        " | connection_index=" + client.index +
        " | player_key=" + mapping.playerKey +
        " | newly_created=" + mapping.isNew);

    playerKeysByClient[client.index] = mapping.playerKey;
    bindProbePlayerEntity(client, mapping.playerKey, 0);
    let ownedId = playerSpawnedCars[client.index];
    let ownedVehicle = ownedId === undefined ? null : getElementFromId(ownedId);
    if (ownedVehicle) ensureVehicleCondition(client.index, ownedVehicle.name || "unknown");

    // The persistent player key is deliberately not sent back to the client.
    triggerNetworkEvent("els:identityStorageProbeResult", client, mapping.isNew);
});

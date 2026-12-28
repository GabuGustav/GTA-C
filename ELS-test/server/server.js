"use strict";

let playerSpawnedCars = {};
let vehicleStages = {};   // { [vehicleId]: stage }
let playerKeysByClient = {};
let vehicleKeysByClient = {};
let vehicleRecoveryTriggered = {};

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
    if (!entityCoreAvailable || !element || !element.isType(ELEMENT_VEHICLE)) return;

    let vehicleId = element.id;
    let removed = entityCore.unregister_entity(vehicleId);
    for (let index in playerSpawnedCars) {
        if (playerSpawnedCars[index] === vehicleId && vehicleKeysByClient[index]) {
            entityCore.set_vehicle_condition_status(vehicleKeysByClient[index], "total_loss");
            console.log("[ELS Damage] Destroyed owned vehicle marked total_loss | vehicle=" + vehicleId);
        }
    }

    console.log("[ELS EntityCore] vehicle destroyed | vehicle=" + vehicleId +
        " | removed_from_registry=" + removed);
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
        if (car) destroyElement(car);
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
    let entity = entityCore.get_entity(vehicleId);
    if (entity && entity.entity_key) entityCore.set_entity_owner(entity.entity_key, ownerKey);
    entityCore.set_metadata(vehicleId, "els_test", "vehicle_key", vehicleKey);
    console.log("[ELS Damage] Condition record created | vehicle=" + vehicleId + " | vehicle_key=" + vehicleKey);
    return vehicleKey;
}
function cleanupPlayerVehicles(clientIndex) {
    destroyById(playerSpawnedCars[clientIndex]);
    delete playerSpawnedCars[clientIndex];
    delete vehicleKeysByClient[clientIndex];
    delete vehicleRecoveryTriggered[clientIndex];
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
    if (typeof veh.setSyncer === "function") veh.setSyncer(client);

    playerSpawnedCars[client.index] = veh.id;
    delete vehicleRecoveryTriggered[client.index];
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

addNetworkHandler("els:recallOwnedVehicle", function(client) {
    let vehicleId = playerSpawnedCars[client.index];
    let vehicle = vehicleId === undefined ? null : getElementFromId(vehicleId);
    if (!vehicle || !client.player) {
        triggerNetworkEvent("els:recallResult", client, false, "No active owned vehicle or player ped.");
        return;
    }
    let a = client.player.position, b = vehicle.position;
    let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    if (dx*dx + dy*dy + dz*dz < 10000) {
        triggerNetworkEvent("els:recallResult", client, false, "Owned vehicle is already nearby.");
        return;
    }
    let h = client.player.heading;
    vehicle.position = new Vec3(a.x - Math.sin(h)*5.0, a.y + Math.cos(h)*5.0, a.z + 0.5);
    vehicle.heading = h;
    if (typeof vehicle.setSyncer === "function") vehicle.setSyncer(client);
    console.log("[ELS Recovery] Recalled existing vehicle without repair | vehicle=" + vehicleId);
    triggerNetworkEvent("els:recallResult", client, true, "Vehicle recalled without repair.");
});


addNetworkHandler("els:vehicleDamageSnapshot", function(client, vehicleId, body, engine, tank, doors) {
    if (playerSpawnedCars[client.index] !== vehicleId) return;
    let vehicle = getElementFromId(vehicleId);
    let vehicleKey = vehicleKeysByClient[client.index];
    if (!vehicle || !vehicleKey || !entityCoreAvailable) return;
    let values = [body, engine, tank, doors];
    if (!values.every(function(v) { return typeof v === "number" && Number.isFinite(v); })) return;
    if (body < 0 || body > 1000 || engine < 0 || engine > 1000 || tank < 0 || tank > 1000 || doors < 0 || doors > 6 || Math.floor(doors) !== doors) return;
    let previous = entityCore.get_vehicle_condition(vehicleKey);
    if (!previous || previous.status === "total_loss") return;
    // Condition is damage-persistent: health may only decrease and damaged-door
    // count may only increase. This prevents an ELS-side reset from being saved
    // as a repair or from undoing a previous damage snapshot.
    body = Math.min(body, previous.body_health);
    engine = Math.min(engine, previous.engine_health);
    tank = Math.min(tank, previous.tank_health);
    doors = Math.max(doors, previous.damaged_doors);
    entityCore.set_vehicle_condition_value(vehicleKey, "body_health", body);
    entityCore.set_vehicle_condition_value(vehicleKey, "engine_health", engine);
    entityCore.set_vehicle_condition_value(vehicleKey, "tank_health", tank);
    entityCore.set_vehicle_condition_value(vehicleKey, "damaged_doors", doors);
    if (body !== previous.body_health || engine !== previous.engine_health ||
        tank !== previous.tank_health || doors !== previous.damaged_doors) {
        console.log("[ELS Damage] Condition snapshot | vehicle=" + vehicleId +
            " | body=" + body + " | engine=" + engine + " | tank=" + tank +
            " | damagedDoors=" + doors + " | vehicle_key=" + vehicleKey);
    }
    if (engine <= 0) {
        entityCore.set_vehicle_condition_status(vehicleKey, "total_loss");
        console.log("[ELS Damage] Engine health zero; total loss | vehicle=" + vehicleId);
        return;
    }
    if (engine <= 250 && !vehicleRecoveryTriggered[client.index]) {
        vehicleRecoveryTriggered[client.index] = true;
        if (client.player) {
            let p = client.player.position, h = client.player.heading;
            vehicle.position = new Vec3(p.x - Math.sin(h)*5.0, p.y + Math.cos(h)*5.0, p.z + 0.5);
            vehicle.heading = h;
            if (typeof vehicle.setSyncer === "function") vehicle.setSyncer(client);
            console.log("[ELS Recovery] Critical-damage recovery without repair | engine=" + engine + " | vehicle=" + vehicleId);
        }
    } else if (engine > 250) vehicleRecoveryTriggered[client.index] = false;
});

addNetworkHandler("els:recallOwnedVehicle", function(client) {
    let id = playerSpawnedCars[client.index];
    let vehicle = id === undefined ? null : getElementFromId(id);
    let key = vehicleKeysByClient[client.index];
    if (!vehicle || !key || !client.player || !entityCoreAvailable) return;
    let condition = entityCore.get_vehicle_condition(key);
    if (!condition || condition.status === "total_loss" || condition.engine_health <= 0) {
        if (condition && condition.status !== "total_loss") entityCore.set_vehicle_condition_status(key, "total_loss");
        console.log("[ELS Recovery] Recall denied: vehicle is a total loss | vehicle=" + id);
        return;
    }
    let a = client.player.position, b = vehicle.position;
    let dx = a.x-b.x, dy = a.y-b.y, dz = a.z-b.z;
    if (dx*dx+dy*dy+dz*dz < 10000) return;
    let h = client.player.heading;
    vehicle.position = new Vec3(a.x-Math.sin(h)*5.0, a.y+Math.cos(h)*5.0, a.z+0.5);
    vehicle.heading = h;
    if (typeof vehicle.setSyncer === "function") vehicle.setSyncer(client);
    console.log("[ELS Recovery] F4 recalled existing vehicle without repair | vehicle=" + id + " | engine=" + condition.engine_health);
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

"use strict";

let playerSpawnedCars = {};
let vehicleStages = {};   // { [vehicleId]: stage }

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

function cleanupPlayerVehicles(clientIndex) {
    destroyById(playerSpawnedCars[clientIndex]);
    delete playerSpawnedCars[clientIndex];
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
    console.log("[ELS Server] " + client.name + " owns " + entry.model + " (element " + veh.id + ")");

    // This is the live M3 path: the resource supplies the real server element ID
    // to EntityCore immediately after creating the vehicle.
    discoverVehicle(veh, "ELS vehicle creation");

    setTimeout(function() {
        if (client.player && getElementFromId(veh.id)) {
            client.player.warpIntoVehicle(veh, 0);
        }
    }, 500);

    triggerNetworkEvent("els:vehicleSpawned", client, veh.id, entry.model);
}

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
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;
    for (let index in playerSpawnedCars) destroyById(playerSpawnedCars[index]);
    playerSpawnedCars = {};
});

"use strict";

let playerSpawnedCars = {};
let playerAddonCars = {}; // { [clientIndex]: { model, pos, heading, stage } }
let clientAddonReady = {};

const DEFAULT_SPAWN_POS = new Vec3(102.0, 850.0, 15.0);
const DEFAULT_SKIN = 0;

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
        // Send any already-spawned addon cars to the newly joined player
        for (let ownerIdx in playerAddonCars) {
            let ac = playerAddonCars[ownerIdx];
            triggerNetworkEvent("els:spawnAddon", client, Number(ownerIdx), ac.model, ac.pos, ac.heading, false);
            if (ac.stage > 0) {
                triggerNetworkEvent("els:syncAddonStage", client, Number(ownerIdx), ac.stage);
            }
        }
    }, 1000);
});

addNetworkHandler("els:modelsReady", function(client, addonReady) {
    clientAddonReady[client.index] = Boolean(addonReady);
});

function cleanupPlayerVehicles(clientIndex) {
    if (playerSpawnedCars[clientIndex] !== undefined) {
        try {
            let oldVeh = getElementFromId(playerSpawnedCars[clientIndex]);
            if (oldVeh && oldVeh.id !== -1 && typeof oldVeh.destroy === "function") {
                oldVeh.destroy();
            }
        } catch (e) {}
        delete playerSpawnedCars[clientIndex];
    }
    if (playerAddonCars[clientIndex] !== undefined) {
        delete playerAddonCars[clientIndex];
        triggerNetworkEvent("els:removeAddon", null, clientIndex);
    }
}

function spawnPoliceCarForClient(client, modelName, clientPos, clientHeading) {
    let ped = ensurePlayerSpawned(client, clientPos, clientHeading);
    if (!ped) return;

    let entry = null;
    for (let i = 0; i < POLICE_CATALOG.length; i++) {
        if (POLICE_CATALOG[i].model.toLowerCase() === String(modelName).toLowerCase()) {
            entry = POLICE_CATALOG[i];
            break;
        }
    }
    if (!entry) return;

    cleanupPlayerVehicles(client.index);

    let p = clientPos || ped.position;
    let h = (clientHeading !== undefined && clientHeading !== null) ? clientHeading : ped.heading;
    let spawnPos = new Vec3(
        p.x - Math.sin(h) * 4.0,
        p.y + Math.cos(h) * 4.0,
        p.z + 0.5
    );

    // 1. True Addon Vehicle (lapd1 - lapd4): Spawn via native client CREATE_CAR + network sync
    if (entry.addon) {
        playerAddonCars[client.index] = {
            model: entry.model,
            pos: spawnPos,
            heading: h,
            stage: 0
        };
        console.log("[ELS Server] Broadcasting independent addon vehicle '" + entry.model + "' for " + client.name);
        triggerNetworkEvent("els:spawnAddon", null, client.index, entry.model, spawnPos, h, true);
        messageClient("[ELS] Spawned Addon: " + entry.label, client, toColour(0, 200, 255, 255));
        return;
    }

    // 2. Base Game Vehicle: Spawn via server gta.createVehicle
    let modelHash = getModelHash(entry.model);
    let veh = gta.createVehicle(modelHash, spawnPos);
    if (!veh) {
        messageClient("[ELS] Server could not create base vehicle: " + entry.model, client, toColour(255, 80, 80, 255));
        return;
    }

    veh.heading = h;
    veh.colour1 = 0;
    veh.colour2 = 113;
    if (typeof veh.setSyncer === "function") veh.setSyncer(client);
    veh.setData("els:stage", 0, true);
    playerSpawnedCars[client.index] = veh.id;

    setTimeout(function() {
        if (client.player && veh && veh.id !== -1) {
            client.player.warpIntoVehicle(veh, 0);
        }
    }, 150);

    triggerNetworkEvent("els:vehicleSpawned", client, veh.id);
    messageClient("[ELS] Spawned: " + entry.label, client, toColour(0, 200, 255, 255));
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
    let cleanStage = Math.max(0, Math.min(3, Number(stage) || 0));

    if (playerAddonCars[client.index]) {
        playerAddonCars[client.index].stage = cleanStage;
        triggerNetworkEvent("els:syncAddonStage", null, client.index, cleanStage);
        return;
    }

    let ped = client.player;
    if (!ped || !ped.vehicle || ped.vehicle.id !== vehicleId) return;
    ped.vehicle.setData("els:stage", cleanStage, true);
});

addNetworkHandler("els:syncAddonTransform", function(client, pos, heading) {
    if (!playerAddonCars[client.index]) return;
    playerAddonCars[client.index].pos = pos;
    playerAddonCars[client.index].heading = heading;
    let clients = getClients();
    for (let i = 0; i < clients.length; i++) {
        if (clients[i].index !== client.index) {
            triggerNetworkEvent("els:updateAddonTransform", clients[i], client.index, pos, heading);
        }
    }
});

addEventHandler("OnPlayerQuit", function(event, client) {
    cleanupPlayerVehicles(client.index);
    delete clientAddonReady[client.index];
});

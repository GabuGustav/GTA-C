"use strict";

const LIVE_MOD_FILE = "mod";
const ASSET_FOLDER = "mod/vehicles";
const MODEL_NAME = "lapd1";

let liveModLoaded = false;
let spawnInProgress = false;
let lastSpawnedVehicle = null;
let lastControlVehicle = null;

function getModelHash(name) {
    const key = name.toLowerCase();
    let hash = 0;

    for (let i = 0; i < key.length; i++) {
        hash += key.charCodeAt(i);
        hash = (hash + (hash << 10)) >>> 0;
        hash = (hash ^ (hash >>> 6)) >>> 0;
    }

    hash = (hash + (hash << 3)) >>> 0;
    hash = (hash ^ (hash >>> 11)) >>> 0;
    hash = (hash + (hash << 15)) >>> 0;
    return hash >>> 0;
}

function loadTestMod() {
    if (liveModLoaded) return;

    try {
        liveModLoaded = gta.liveMods.load(LIVE_MOD_FILE) === true;
        console.log("[LiveMod-Minimal] gta.liveMods.load('" + LIVE_MOD_FILE + "') -> " + liveModLoaded);

        if (liveModLoaded) {
            const assetsLoaded = gta.liveMods.loadAssets(ASSET_FOLDER) === true;
            console.log("[LiveMod-Minimal] gta.liveMods.loadAssets('" + ASSET_FOLDER + "') -> " + assetsLoaded);
        }
    } catch (error) {
        console.log("[LiveMod-Minimal] Load threw: " + error);
    }
}

function logEmergencyClassification(vehicle, label) {
    if (!vehicle) return;

    try {
        console.log("[LiveMod-Minimal] " + label + " isEmergencyServicesVehicle: " +
            natives.isEmergencyServicesVehicle(vehicle));
    } catch (error) {
        console.log("[LiveMod-Minimal] " + label + " emergency classification check threw: " + error);
    }

    try {
        console.log("[LiveMod-Minimal] " + label + " isCarSirenOn: " +
            natives.isCarSirenOn(vehicle));
    } catch (error) {
        console.log("[LiveMod-Minimal] " + label + " isCarSirenOn check threw: " + error);
    }
}

function spawnVehicleByName(modelName, isControl) {
    if (isControl !== true && !liveModLoaded) {
        console.log("[LiveMod-Minimal] Addon spawn blocked: content.dat did not report a successful load.");
        return;
    }

    if (spawnInProgress) {
        console.log("[LiveMod-Minimal] Spawn blocked: another model is still loading.");
        return;
    }
    if (!localPlayer) {
        console.log("[LiveMod-Minimal] Spawn blocked: localPlayer is unavailable.");
        return;
    }

    const modelHash = getModelHash(modelName);
    spawnInProgress = true;

    try {
        console.log("[LiveMod-Minimal] Requesting model '" + modelName + "' hash=" + modelHash);
        natives.requestModel(modelHash);

        let attempts = 0;
        const waitForModel = setInterval(function() {
            attempts++;

            let loaded = false;
            try {
                loaded = natives.hasModelLoaded(modelHash) === true;
            } catch (error) {
                console.log("[LiveMod-Minimal] hasModelLoaded threw: " + error);
                clearInterval(waitForModel);
                spawnInProgress = false;
                return;
            }

            if (!loaded && attempts < 50) return;

            clearInterval(waitForModel);
            spawnInProgress = false;

            if (!loaded) {
                console.log("[LiveMod-Minimal] Model '" + modelName + "' did not enter RAM after 5 seconds.");
                return;
            }

            const playerPos = localPlayer.position;
            const spawnPos = new Vec3(playerPos.x + (isControl ? 8.0 : 4.0), playerPos.y, playerPos.z);

            try {
                const vehicle = gta.createVehicle(modelHash | 0, spawnPos);
                console.log("[LiveMod-Minimal] gta.createVehicle('" + modelName + "') result: " + (vehicle ? "created" : "null"));
                if (vehicle) {
                    vehicle.heading = localPlayer.heading;
                    if (isControl) {
                        lastControlVehicle = vehicle;
                        console.log("[LiveMod-Minimal] Stored stock police control vehicle.");
                        logEmergencyClassification(vehicle, "Stock police");
                    } else {
                        lastSpawnedVehicle = vehicle;
                        console.log("[LiveMod-Minimal] Stored LAPD1 for siren test.");
                        logEmergencyClassification(vehicle, "LAPD1");
                    }
                }
            } catch (error) {
                console.log("[LiveMod-Minimal] gta.createVehicle threw: " + error);
            }
        }, 100);
    } catch (error) {
        spawnInProgress = false;
        console.log("[LiveMod-Minimal] requestModel threw: " + error);
    }
}

function toggleVehicleSiren(vehicle, label) {
    if (!vehicle) {
        console.log("[LiveMod-Minimal] " + label + ": spawn the vehicle first.");
        return;
    }

    try {
        const previousState = vehicle.siren;
        vehicle.siren = !previousState;
        const resultingState = vehicle.siren;
        console.log("[LiveMod-Minimal] " + label + " vehicle.siren: " + previousState + " -> " + resultingState);
    } catch (error) {
        console.log("[LiveMod-Minimal] " + label + " vehicle.siren read/write threw: " + error);
    }
}

function toggleVehicleSirenNative(vehicle, label) {
    if (!vehicle) {
        console.log("[LiveMod-Minimal] " + label + ": spawn the vehicle first.");
        return;
    }

    try {
        const previousState = natives.isCarSirenOn(vehicle);
        natives.switchCarSiren(vehicle, !previousState);
        const resultingState = natives.isCarSirenOn(vehicle);
        console.log("[LiveMod-Minimal] " + label + " native siren: " + previousState + " -> " + resultingState);
    } catch (error) {
        console.log("[LiveMod-Minimal] " + label + " native siren call threw: " + error);
    }
}

addCommandHandler("lapd1test", function() {
    spawnVehicleByName(MODEL_NAME, false);
});

addCommandHandler("lapd1siren", function() {
    toggleVehicleSiren(lastSpawnedVehicle, "LAPD1");
});

addCommandHandler("policecontrol", function() {
    spawnVehicleByName("police", true);
});

addCommandHandler("policesiren", function() {
    toggleVehicleSiren(lastControlVehicle, "Stock police");
});

addCommandHandler("lapd1native", function() {
    toggleVehicleSirenNative(lastSpawnedVehicle, "LAPD1");
});

addCommandHandler("policenative", function() {
    toggleVehicleSirenNative(lastControlVehicle, "Stock police");
});

addCommandHandler("lapd1class", function() {
    logEmergencyClassification(lastSpawnedVehicle, "LAPD1");
});

addCommandHandler("policeclass", function() {
    logEmergencyClassification(lastControlVehicle, "Stock police");
});

addEventHandler("OnResourceReady", function(event, resource) {
    if (resource === thisResource) {
        loadTestMod();
    }
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;

    if (liveModLoaded) {
        try {
            gta.liveMods.unload(LIVE_MOD_FILE);
            console.log("[LiveMod-Minimal] Unloaded '" + LIVE_MOD_FILE + "'.");
        } catch (error) {
            console.log("[LiveMod-Minimal] Unload threw: " + error);
        }
        liveModLoaded = false;
    }
});

"use strict";

const LIVE_MOD_FILE = "mod";
const ASSET_FOLDER = "mod/vehicles";
const MODEL_NAME = "lapd1";

let liveModLoaded = false;
let spawnInProgress = false;
let lastSpawnedVehicle = null;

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

function spawnTestVehicle() {
    if (!liveModLoaded) {
        console.log("[LiveMod-Minimal] Spawn blocked: content.dat did not report a successful load.");
        return;
    }

    if (spawnInProgress) return;
    if (!localPlayer) {
        console.log("[LiveMod-Minimal] Spawn blocked: localPlayer is unavailable.");
        return;
    }

    const modelHash = getModelHash(MODEL_NAME);
    spawnInProgress = true;

    try {
        console.log("[LiveMod-Minimal] Requesting model '" + MODEL_NAME + "' hash=" + modelHash);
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
                console.log("[LiveMod-Minimal] Model did not enter RAM after 5 seconds.");
                return;
            }

            const playerPos = localPlayer.position;
            const spawnPos = new Vec3(playerPos.x + 4.0, playerPos.y, playerPos.z);

            try {
                const vehicle = gta.createVehicle(modelHash | 0, spawnPos);
                console.log("[LiveMod-Minimal] gta.createVehicle result: " + (vehicle ? "created" : "null"));
                if (vehicle) {
                    vehicle.heading = localPlayer.heading;
                    lastSpawnedVehicle = vehicle;
                    console.log("[LiveMod-Minimal] Stored spawned vehicle for /lapd1siren test.");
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

function toggleTestVehicleSiren() {
    if (!lastSpawnedVehicle) {
        console.log("[LiveMod-Minimal] Siren test: spawn LAPD1 first with /lapd1test.");
        return;
    }

    try {
        const previousState = lastSpawnedVehicle.siren;
        lastSpawnedVehicle.siren = !previousState;
        console.log("[LiveMod-Minimal] vehicle.siren: " + previousState + " -> " + lastSpawnedVehicle.siren);
    } catch (error) {
        console.log("[LiveMod-Minimal] vehicle.siren read/write threw: " + error);
    }
}

addCommandHandler("lapd1test", function() {
    spawnTestVehicle();
});

addCommandHandler("lapd1siren", function() {
    toggleTestVehicleSiren();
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

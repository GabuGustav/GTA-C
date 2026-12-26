"use strict";

const LIVE_MOD_FILE = "mod";
const ASSET_FOLDER = "mod/vehicles";
const POLICE_MODEL = "police";

let liveModLoaded = false;
let spawnInProgress = false;
let lastPoliceVehicle = null;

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
        console.log("[PoliceIdentity] gta.liveMods.load('" + LIVE_MOD_FILE + "') -> " + liveModLoaded);
        if (liveModLoaded) {
            const assetsLoaded = gta.liveMods.loadAssets(ASSET_FOLDER) === true;
            console.log("[PoliceIdentity] gta.liveMods.loadAssets('" + ASSET_FOLDER + "') -> " + assetsLoaded);
        }
    } catch (error) {
        console.log("[PoliceIdentity] Load threw: " + error);
    }
}

function logPoliceState(vehicle) {
    if (!vehicle) return;
    try {
        console.log("[PoliceIdentity] isEmergencyServicesVehicle: " +
            natives.isEmergencyServicesVehicle(vehicle));
    } catch (error) {
        console.log("[PoliceIdentity] emergency classification check threw: " + error);
    }
    try {
        console.log("[PoliceIdentity] isCarSirenOn: " + natives.isCarSirenOn(vehicle));
    } catch (error) {
        console.log("[PoliceIdentity] isCarSirenOn check threw: " + error);
    }
}

function spawnPoliceIdentity() {
    if (!liveModLoaded) {
        console.log("[PoliceIdentity] Spawn blocked: LiveMod content did not load.");
        return;
    }
    if (spawnInProgress) {
        console.log("[PoliceIdentity] Spawn blocked: model request already in progress.");
        return;
    }
    if (!localPlayer) {
        console.log("[PoliceIdentity] Spawn blocked: localPlayer is unavailable.");
        return;
    }

    const modelHash = getModelHash(POLICE_MODEL);
    spawnInProgress = true;
    try {
        console.log("[PoliceIdentity] Requesting existing model identity '" + POLICE_MODEL +
            "' hash=" + modelHash);
        natives.requestModel(modelHash);
        let attempts = 0;
        const waitForModel = setInterval(function() {
            attempts++;
            let loaded = false;
            try {
                loaded = natives.hasModelLoaded(modelHash) === true;
            } catch (error) {
                console.log("[PoliceIdentity] hasModelLoaded threw: " + error);
                clearInterval(waitForModel);
                spawnInProgress = false;
                return;
            }
            if (!loaded && attempts < 50) return;

            clearInterval(waitForModel);
            spawnInProgress = false;
            if (!loaded) {
                console.log("[PoliceIdentity] Model '" + POLICE_MODEL +
                    "' did not enter RAM after 5 seconds.");
                return;
            }

            const p = localPlayer.position;
            const spawnPos = new Vec3(p.x + 5.0, p.y, p.z);
            try {
                const vehicle = gta.createVehicle(modelHash | 0, spawnPos);
                console.log("[PoliceIdentity] gta.createVehicle('" + POLICE_MODEL +
                    "') result: " + (vehicle ? "created" : "null"));
                if (vehicle) {
                    vehicle.heading = localPlayer.heading;
                    lastPoliceVehicle = vehicle;
                    logPoliceState(vehicle);
                }
            } catch (error) {
                console.log("[PoliceIdentity] gta.createVehicle threw: " + error);
            }
        }, 100);
    } catch (error) {
        spawnInProgress = false;
        console.log("[PoliceIdentity] requestModel threw: " + error);
    }
}

function togglePoliceIdentitySiren() {
    if (!lastPoliceVehicle) {
        console.log("[PoliceIdentity] Spawn the test vehicle first with /policeidentity.");
        return;
    }
    try {
        const before = natives.isCarSirenOn(lastPoliceVehicle);
        natives.switchCarSiren(lastPoliceVehicle, !before);
        const after = natives.isCarSirenOn(lastPoliceVehicle);
        console.log("[PoliceIdentity] Native siren: " + before + " -> " + after);
    } catch (error) {
        console.log("[PoliceIdentity] Native siren call threw: " + error);
    }
}

addCommandHandler("policeidentity", spawnPoliceIdentity);
addCommandHandler("policeidentitysiren", togglePoliceIdentitySiren);

addEventHandler("OnResourceReady", function(event, resource) {
    if (resource === thisResource) loadTestMod();
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource || !liveModLoaded) return;
    try {
        gta.liveMods.unload(LIVE_MOD_FILE);
        console.log("[PoliceIdentity] Unloaded '" + LIVE_MOD_FILE + "'.");
    } catch (error) {
        console.log("[PoliceIdentity] Unload threw: " + error);
    }
    liveModLoaded = false;
});

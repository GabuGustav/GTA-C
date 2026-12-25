"use strict";

let addonVehicles = {}; // { [ownerIndex]: { handle, model, stage, slicktop } }
let myAddonCar = null;

function isVehicleStreamed(veh) {
    if (!veh) return false;
    try {
        if (typeof natives.doesVehicleExist === "function") {
            return natives.doesVehicleExist(veh) === true;
        }
        return veh.position !== null;
    } catch (e) {
        return false;
    }
}

addNetworkHandler("els:spawnAddon", function(ownerIndex, modelName, pos, heading, warpIn) {
    if (addonVehicles[ownerIndex] && addonVehicles[ownerIndex].handle) {
        try {
            let old = addonVehicles[ownerIndex].handle;
            if (typeof old.destroy === "function") old.destroy();
            else natives.deleteCar(old);
        } catch (e) {}
        delete addonVehicles[ownerIndex];
    }

    let hash = getModelHash(modelName);
    if (!natives.hasModelLoaded(hash)) {
        natives.requestModel(hash);
    }

    let isSlick = false;
    for (let i = 0; i < POLICE_CATALOG.length; i++) {
        if (POLICE_CATALOG[i].model === modelName) {
            isSlick = Boolean(POLICE_CATALOG[i].slicktop);
            break;
        }
    }

    let tries = 0;
    function tryCreate() {
        tries++;
        if (!natives.hasModelLoaded(hash)) {
            if (tries < 30) return setTimeout(tryCreate, 100);
            console.log("[ELS] Addon model failed to load in RAM: " + modelName);
            return;
        }

                let spawnVec = new Vec3(pos.x, pos.y, pos.z);
        let carObj = null;

        // Spawn natively via GTA IV's CREATE_CAR opcode (argument 2 is Vector3D / Vec3)
        if (typeof natives.createCar === "function") {
            try {
                carObj = natives.createCar(hash | 0, spawnVec, true);
            } catch (e) {
                console.log("[ELS] natives.createCar error: " + e);
            }
        }

        if (!carObj) {
            console.log("[ELS] Failed to spawn local addon vehicle: " + modelName);
            return;
        }

        try {
            if (typeof carObj === "object") {
                carObj.heading = heading;
                carObj.colour1 = 0;
                carObj.colour2 = 113;
            } else {
                natives.setCarHeading(carObj, heading);
                natives.changeCarColour(carObj, 0, 113);
            }
            natives.setCarOnGroundProperly(carObj);
        } catch (e) {}

        addonVehicles[ownerIndex] = {
            handle: carObj,
            model: modelName,
            stage: 0,
            slicktop: isSlick
        };

        let myIdx = (typeof localClient !== "undefined" && localClient) ? localClient.index : ownerIndex;
        if (warpIn && localPlayer && ownerIndex === myIdx) {
            myAddonCar = addonVehicles[ownerIndex];
            try {
                if (typeof carObj === "object" && typeof localPlayer.warpIntoVehicle === "function") {
                    localPlayer.warpIntoVehicle(carObj, 0);
                } else {
                    natives.warpCharIntoCar(localPlayer, carObj);
                }
            } catch (e) {}
        }
    }
    tryCreate();
});

addNetworkHandler("els:removeAddon", function(ownerIndex) {
    if (addonVehicles[ownerIndex] && addonVehicles[ownerIndex].handle) {
        try {
            let old = addonVehicles[ownerIndex].handle;
            if (typeof old.destroy === "function") old.destroy();
            else natives.deleteCar(old);
        } catch (e) {}
        delete addonVehicles[ownerIndex];
    }
    if (myAddonCar && !isVehicleStreamed(myAddonCar.handle)) {
        myAddonCar = null;
    }
});

addNetworkHandler("els:syncAddonStage", function(ownerIndex, stage) {
    if (addonVehicles[ownerIndex]) {
        addonVehicles[ownerIndex].stage = Number(stage) || 0;
    }
});

addNetworkHandler("els:updateAddonTransform", function(ownerIndex, pos, heading) {
    let entry = addonVehicles[ownerIndex];
    if (!entry || !isVehicleStreamed(entry.handle)) return;
    try {
        if (typeof entry.handle === "object") {
            entry.handle.position = new Vec3(pos.x, pos.y, pos.z);
            entry.handle.heading = heading;
        } else {
            natives.setCarCoordinatesNoOffset(entry.handle, pos.x, pos.y, pos.z);
            natives.setCarHeading(entry.handle, heading);
        }
    } catch (e) {}
});

// Broadcast local addon cruiser position & heading to other players every 100ms
setInterval(function() {
    if (!myAddonCar || !isVehicleStreamed(myAddonCar.handle)) return;
    try {
        let pos = (typeof myAddonCar.handle === "object")
            ? myAddonCar.handle.position
            : natives.getCarCoordinates(myAddonCar.handle);
        let heading = (typeof myAddonCar.handle === "object")
            ? myAddonCar.handle.heading
            : natives.getCarHeading(myAddonCar.handle);
        triggerNetworkEvent("els:syncAddonTransform", pos, heading);
    } catch (e) {}
}, 100);

// Ground standard server-created vehicles once streamed in
addNetworkHandler("els:vehicleSpawned", function(vehicleId) {
    let tries = 0;
    function ground() {
        tries++;
        let v = getElementFromId(vehicleId);
        if (v && v.id !== -1 && isVehicleStreamed(v)) {
            try {
                natives.setCarOnGroundProperly(v);
            } catch (e) {}
            return;
        }
        if (tries < 20) setTimeout(ground, 100);
    }
    ground();
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;
    for (let ownerIdx in addonVehicles) {
        if (addonVehicles[ownerIdx] && addonVehicles[ownerIdx].handle) {
            try {
                let old = addonVehicles[ownerIdx].handle;
                if (typeof old.destroy === "function") old.destroy();
                else natives.deleteCar(old);
            } catch (e) {}
        }
    }
    addonVehicles = {};
    myAddonCar = null;
});

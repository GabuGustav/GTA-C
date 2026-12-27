"use strict";

// TEST: a second, local copy of the car, attached to the server car with no collision.
// Its extras flash, so toggling them cannot repair the real car. Type /ghost in a car.
let ghosts = {}; // { [vehicleId]: { handle, slicktop, attached } }

function tryNative(label, call) {
    try {
        call();
        console.log("[Ghost] " + label + " worked");
        return true;
    } catch (e) {
        console.log("[Ghost] " + label + " failed: " + e);
        return false;
    }
}

function removeGhost(vehicleId) {
    let ghost = ghosts[vehicleId];
    if (!ghost) return;
    delete ghosts[vehicleId];
    delete lastExtraState["ghost_" + vehicleId];
    try {
        destroyElement(ghost.handle);
    } catch (e) {
        try { natives.deleteCar(ghost.handle); } catch (e2) {
            console.log("[Ghost] Could not remove: " + e2);
        }
    }
}

function createGhost(veh) {
    let entry = POLICE_CATALOG.find(item => getModelHash(item.model) === (veh.modelIndex >>> 0));
    if (!entry) entry = POLICE_CATALOG.find(item => natives.isCarModel(veh, getModelHash(item.model) | 0));
    if (!entry) return console.log("[Ghost] Unknown model");

    let hash = natives.getHashKey(entry.model);
    natives.requestModel(hash);
    natives.loadAllObjectsNow();

    // Spawn above the car so the two do not collide before collision is off
    let p = veh.position;
    let handle = natives.createCar(hash, new Vec3(p.x, p.y, p.z + 8.0), true);
    if (!handle) return console.log("[Ghost] createCar failed");

    tryNative("setCarCollision", () => natives.setCarCollision(handle, false));

    let attached =
        tryNative("attachCarToCar (Vec3)", () =>
            natives.attachCarToCar(handle, veh, 0, new Vec3(0, 0, 0), new Vec3(0, 0, 0))) ||
        tryNative("attachCarToCar (numbers)", () =>
            natives.attachCarToCar(handle, veh, 0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0));

    ghosts[veh.id] = { handle: handle, slicktop: entry.slicktop, attached: attached };
}

addCommandHandler("ghost", function() {
    let veh = localPlayer.vehicle;
    if (!veh || veh.id < 0) return message("[Ghost] Sit in a police car first", toColour(255, 80, 80, 255));
    if (ghosts[veh.id]) return removeGhost(veh.id);
    createGhost(veh);
});

// Flash the copy's extras using the server car's light stage
setInterval(function() {
    for (let id in ghosts) {
        let veh = getElementFromId(Number(id));
        if (!veh || !isVehicleStreamed(veh)) {
            removeGhost(id); // server car is gone
            continue;
        }
        let ghost = ghosts[id];
        updateExtras({ key: "ghost_" + id, handle: ghost.handle, slicktop: ghost.slicktop,
                       stage: vehicleStages[id] || 0 });
    }
}, 130);

// Only used if attaching failed: follow the car every frame
addEventHandler("OnProcess", function() {
    for (let id in ghosts) {
        if (ghosts[id].attached) continue;
        let veh = getElementFromId(Number(id));
        if (!veh) continue;
        try {
            ghosts[id].handle.position = veh.position;
            ghosts[id].handle.heading = veh.heading;
        } catch (e) {}
    }
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource === thisResource) Object.keys(ghosts).forEach(removeGhost);
});

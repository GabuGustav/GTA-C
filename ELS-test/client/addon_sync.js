"use strict";

// Every car, add-on or stock, is created and synced by the server.
// This file only keeps the light stages and settles new cars on the ground.
let vehicleStages = {}; // { [vehicleId]: stage }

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

addNetworkHandler("els:syncStage", function(vehicleId, stage) {
    vehicleStages[vehicleId] = Number(stage) || 0;
});

// Ground standard server-created vehicles once streamed in
addNetworkHandler("els:vehicleSpawned", function(vehicleId) {
    let tries = 0;
    function ground() {
        tries++;
        let v = getElementFromId(vehicleId);
        if (v && v.id !== -1 && isVehicleStreamed(v)) {
            try { natives.setCarOnGroundProperly(v); } catch (e) {}
            return;
        }
        if (tries < 30) setTimeout(ground, 100);
    }
    ground();
});

"use strict";

function toggleELSStage() {
    if (!localPlayer) return;

    let veh = localPlayer.vehicle;
    if (!veh || veh.id < 0 || !isELSVehicle(veh)) return;

    let nextStage = ((vehicleStages[veh.id] || 0) + 1) % 4;
    vehicleStages[veh.id] = nextStage;
    message("[ELS] Stage: " + nextStage, toColour(0, 200, 255, 255));
    triggerNetworkEvent("els:setStage", veh.id, nextStage);
}

const KEY_J = (typeof SDLK_j !== "undefined") ? SDLK_j : 0x6A;
bindKey(KEY_J, KEYSTATE_DOWN, toggleELSStage);
addCommandHandler("els", toggleELSStage);


// Recall the current player's owned ELS vehicle. The server moves the existing
// element; it does not create a replacement or repair its condition.
bindKey(SDLK_F4, KEYSTATE_DOWN, function () {
    triggerNetworkEvent("els:recallOwnedVehicle");
    message("[ELS] Vehicle recall requested.", toColour(0, 200, 255, 255));
});

addNetworkHandler("els:recallResult", function(success, resultMessage) {
    let colour = success ? toColour(0, 200, 255, 255) : toColour(255, 90, 90, 255);
    message("[ELS] " + resultMessage, colour);
});

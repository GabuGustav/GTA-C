"use strict";

function toggleELSStage() {
    if (!localPlayer) return;

    // 1. Check if driving our independent addon cruiser (lapd1 - lapd4)
    if (myAddonCar && isVehicleStreamed(myAddonCar.handle) && natives.isCharInCar(localPlayer, myAddonCar.handle)) {
        let nextStage = (myAddonCar.stage + 1) % 4;
        myAddonCar.stage = nextStage;
        message("[ELS] Stage: " + nextStage, toColour(0, 200, 255, 255));
        triggerNetworkEvent("els:setStage", -1, nextStage);
        return;
    }

    // 2. Otherwise check standard server vehicle
    if (!localPlayer.vehicle) return;
    let veh = localPlayer.vehicle;
    if (!isELSVehicle(veh)) return;

    let currentStage = getVehicleELSStage(veh);
    let nextStage = (currentStage + 1) % 4;

    localOverrideStage[veh.id] = nextStage;
    message("[ELS] Stage: " + nextStage, toColour(0, 200, 255, 255));
    triggerNetworkEvent("els:setStage", veh.id, nextStage);
}

const KEY_J = (typeof SDLK_j !== "undefined") ? SDLK_j : 0x6A;
bindKey(KEY_J, KEYSTATE_DOWN, toggleELSStage);
addCommandHandler("els", toggleELSStage);

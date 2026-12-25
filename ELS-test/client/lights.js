"use strict";

let patternTick = 0;
let lastExtraState = {};     // { [vehKey]: { [extra]: boolean } }
let localOverrideStage = {};

function setExtraCached(veh, cacheKey, extra, turnOn) {
    if (!isVehicleStreamed(veh)) return;
    if (!lastExtraState[cacheKey]) lastExtraState[cacheKey] = {};
    if (lastExtraState[cacheKey][extra] === turnOn) return;

    try {
        // In GTA IV: false = ON, true = OFF
        natives.turnOffVehicleExtra(veh, extra, !turnOn);
        lastExtraState[cacheKey][extra] = turnOn;
    } catch (e) {}
}

function clearVehicleExtras(veh, cacheKey) {
    for (let extra = 1; extra <= 9; extra++) {
        setExtraCached(veh, cacheKey, extra, false);
    }
}

function getVehicleELSStage(veh) {
    let synced = veh.getData("els:stage");
    if (synced !== null && synced !== undefined) {
        return Number(synced) || 0;
    }
    return localOverrideStage[veh.id] || 0;
}

function updateExtrasForTarget(handle, cacheKey, stage, isSlicktop) {
    if (!isVehicleStreamed(handle)) return;
    if (stage === 0) {
        clearVehicleExtras(handle, cacheKey);
        return;
    }

    let patternSet = isSlicktop ? SLICKTOP_PATTERNS : LIGHTBAR_PATTERNS;
    let sequence = patternSet[stage];
    if (!sequence) return;

    let activeExtras = sequence[patternTick % sequence.length];
    for (let extra = 1; extra <= 9; extra++) {
        let shouldBeOn = activeExtras.indexOf(extra) !== -1;
        setExtraCached(handle, cacheKey, extra, shouldBeOn);
    }
}

function renderLightsForTarget(handle, stage, isSlicktop) {
    if (stage === 0 || !isVehicleStreamed(handle)) return;

    let patternSet = isSlicktop ? SLICKTOP_PATTERNS : LIGHTBAR_PATTERNS;
    let extraMap = isSlicktop ? SLICKTOP_EXTRAS : LIGHTBAR_EXTRAS;
    let sequence = patternSet[stage];
    if (!sequence) return;

    let activeExtras = sequence[patternTick % sequence.length];
    for (let j = 0; j < activeExtras.length; j++) {
        let extraId = activeExtras[j];
        let cfg = extraMap[extraId];
        if (!cfg) continue;

        try {
            let worldPos = natives.getOffsetFromCarInWorldCoords(handle, new Vec3(cfg.x, cfg.y, cfg.z));
            if (!worldPos) continue;

            if (typeof natives.drawCorona === "function") {
                try {
                    natives.drawCorona(worldPos, 0.35, 1, 0.0, cfg.r, cfg.g, cfg.b);
                } catch (e) {
                    natives.drawCorona = null;
                }
            }

            if (stage >= 2 && typeof natives.drawLightWithRange === "function") {
                natives.drawLightWithRange(worldPos, cfg.r, cfg.g, cfg.b, 10.0, 2.2);
            }
        } catch (e) {}
    }
}

// Step timer (130ms) to toggle only changed vehicle extras
setInterval(function() {
    patternTick++;

    for (let ownerIdx in addonVehicles) {
        let entry = addonVehicles[ownerIdx];
        updateExtrasForTarget(entry.handle, "addon_" + ownerIdx, entry.stage, entry.slicktop);
    }

    let vehicles = getVehicles();
    for (let i = 0; i < vehicles.length; i++) {
        let veh = vehicles[i];
        if (!isVehicleStreamed(veh) || !isELSVehicle(veh)) continue;
        updateExtrasForTarget(veh, "srv_" + veh.id, getVehicleELSStage(veh), isSlicktopVehicle(veh));
    }
}, 130);

// Render 3D coronas & environmental reflections every frame
addEventHandler("OnProcess", function(event, deltaTime) {
    for (let ownerIdx in addonVehicles) {
        let entry = addonVehicles[ownerIdx];
        renderLightsForTarget(entry.handle, entry.stage, entry.slicktop);
    }

    let vehicles = getVehicles();
    for (let i = 0; i < vehicles.length; i++) {
        let veh = vehicles[i];
        if (!isVehicleStreamed(veh) || !isELSVehicle(veh)) continue;
        renderLightsForTarget(veh, getVehicleELSStage(veh), isSlicktopVehicle(veh));
    }
});

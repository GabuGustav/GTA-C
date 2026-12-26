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


// Read-only diagnostic snapshot for the player's current vehicle and spawned addon vehicles.
// Run /elsdiag at each ELS stage (0, 1, 2, 3).
addCommandHandler("elsdiag", function(command, params) {
    console.log("[ELSDiag] command received");

    let targets = [];
    let seen = [];

    function addTarget(handle, model, stage, source) {
        if (!handle) return;
        for (let i = 0; i < seen.length; i++) {
            if (seen[i] === handle) return;
        }
        seen.push(handle);
        targets.push({ handle: handle, model: model || "unknown", stage: stage, source: source });
    }

    if (typeof addonVehicles !== "undefined") {
        for (let ownerIdx in addonVehicles) {
            let entry = addonVehicles[ownerIdx];
            if (entry && entry.handle && isVehicleStreamed(entry.handle)) {
                addTarget(entry.handle, entry.model, entry.stage, "addon owner " + ownerIdx);
            }
        }
    }

    // Include the vehicle the player is currently sitting in (e.g. stock police).
    try {
        if (localPlayer && localPlayer.vehicle) {
            addTarget(localPlayer.vehicle, "player vehicle", getVehicleELSStage(localPlayer.vehicle), "localPlayer.vehicle");
        }
    } catch (e) {
        console.log("[ELSDiag] Could not read localPlayer.vehicle: " + e);
    }

    if (targets.length === 0) {
        let line = "[ELSDiag] No streamed addon vehicle or occupied player vehicle found.";
        console.log(line);
        message(line, toColour(255, 180, 0, 255));
        return;
    }

    for (let t = 0; t < targets.length; t++) {
        let target = targets[t];
        let header = "[ELSDiag] " + target.model + " | source=" + target.source + " | stage=" + target.stage;
        console.log(header);
        message(header, toColour(0, 220, 255, 255));

        let extraStates = [];
        for (let extra = 1; extra <= 9; extra++) {
            let state = "error";
            try {
                state = natives.isVehicleExtraTurnedOn(target.handle, extra);
            } catch (e) {
                state = "error: " + e;
            }
            extraStates.push(extra + "=" + state);
        }
        let extraLine = "[ELSDiag] extras: " + extraStates.join(", ");
        console.log(extraLine);
        message(extraLine, toColour(180, 255, 180, 255));
    }
});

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


// Read-only diagnostic snapshot for addon vehicle extras and native police classification.
// Run /elsdiag once at each ELS stage (0, 1, 2, 3).
addCommandHandler("elsdiag", function(command, params) {
    if (typeof addonVehicles === "undefined") {
        console.log("[ELSDiag] addonVehicles is not available.");
        return;
    }

    let found = false;
    for (let ownerIdx in addonVehicles) {
        let entry = addonVehicles[ownerIdx];
        if (!entry || !entry.handle || !isVehicleStreamed(entry.handle)) continue;
        found = true;

        let emergency = "unavailable";
        let siren = "unavailable";
        try {
            emergency = natives.isEmergencyServicesVehicle(entry.handle);
        } catch (e) {
            emergency = "error: " + e;
        }
        try {
            siren = natives.isCarSirenOn(entry.handle);
        } catch (e) {
            siren = "error: " + e;
        }

        console.log(
            "[ELSDiag] model=" + entry.model +
            " owner=" + ownerIdx +
            " stage=" + entry.stage +
            " emergencyVehicle=" + emergency +
            " sirenOn=" + siren
        );

        let extraStates = [];
        for (let extra = 1; extra <= 9; extra++) {
            let state = "error";
            try {
                state = natives.isVehicleExtraTurnedOn(entry.handle, extra);
            } catch (e) {
                state = "error: " + e;
            }
            extraStates.push(extra + "=" + state);
        }
        console.log("[ELSDiag] extras " + entry.model + ": " + extraStates.join(", "));
    }

    if (!found) {
        console.log("[ELSDiag] No streamed addon vehicles found. Spawn an addon vehicle first.");
    }
});

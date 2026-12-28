"use strict";

// Switching the car's "extras" repairs the car (tested), so it is off by default.
// /elsextras turns it on.
// Real-vehicle extras are intentionally never toggled: GTA IV can reset dents/health.
// Script-rendered ELS lights below remain active without touching vehicle extras.
const useExtras = false;
let extraFailed = false;
let patternTick = 0;
let lastExtraState = {};  // { [targetKey]: { [extra]: boolean } }
let coronaFailed = false;
let lightFailed = false;

function setExtraCached(target, extra, turnOn) {
    let state = lastExtraState[target.key] || (lastExtraState[target.key] = {});
    if (state[extra] === turnOn) return;

    try {
        // In GTA IV: false = ON, true = OFF
        ELS_DAMAGE.toggleExtra(target.handle, extra, turnOn);
        state[extra] = turnOn;
    } catch (e) {
        if (!extraFailed) console.log("[ELS] turnOffVehicleExtra failed: " + e);
        extraFailed = true;
    }
}

// Police cars near this player
function getELSTargets() {
    return getVehicles()
        .filter(veh => veh.id >= 0 && isVehicleStreamed(veh) && isELSVehicle(veh))
        .map(veh => ({ key: "veh_" + veh.id, handle: veh, slicktop: isSlicktopVehicle(veh),
                       stage: vehicleStages[veh.id] || 0 }));
}

function getActiveLamps(target, stage) {
    let sequence = (target.slicktop ? SLICKTOP_PATTERNS : LIGHTBAR_PATTERNS)[stage];
    return sequence ? sequence[patternTick % sequence.length] : [];
}

function updateExtras(target) {
    let active = getActiveLamps(target, target.stage);
    // Real GTA IV vehicle extras can reset health/dents when enabled. Never
    // activate them on a damaged vehicle; script-rendered lights remain available.
    let damaged = active.length > 0 && ELS_DAMAGE.isDamaged(target);
    for (let extra = 1; extra <= 9; extra++) {
        let wanted = active.indexOf(extra) !== -1;
        setExtraCached(target, extra, wanted && !damaged);
    }
}

// Roof lamps 1-4 on the light bar get a sweeping glow, to imitate rotators
function getGlowOffset(target, id, lamp) {
    if (target.slicktop || id > 4) return new Vec3(lamp.x, lamp.y, lamp.z);

    let angle = (Date.now() % 700) / 700 * Math.PI * 2 + id * Math.PI / 2;
    return new Vec3(lamp.x + Math.cos(angle) * 0.6, lamp.y + Math.sin(angle) * 0.6, lamp.z + 0.1);
}

function renderLights(target) {
    let stage = target.stage;
    if (stage === 0) return;

    let lamps = target.slicktop ? SLICKTOP_EXTRAS : LIGHTBAR_EXTRAS;
    for (let id of getActiveLamps(target, stage)) {
        let lamp = lamps[id];
        if (!lamp) continue;

        let position = null;
        try {
            position = natives.getOffsetFromCarInWorldCoords(target.handle, new Vec3(lamp.x, lamp.y, lamp.z));
        } catch (e) {}
        if (!position) continue;

        if (!coronaFailed) {
            try {
                natives.drawCorona(position, 0.35, 1, 0.0, lamp.r, lamp.g, lamp.b);
            } catch (e) {
                coronaFailed = true;
                console.log("[ELS] drawCorona failed: " + e);
            }
        }

        // If coronas do not work, light every lamp so none goes missing
        if (!lightFailed && (lamp.env || coronaFailed)) {
            try {
                // Small glow at stage 1, wider light at stages 2 and 3
                natives.drawLightWithRange(natives.getOffsetFromCarInWorldCoords(target.handle, getGlowOffset(target, id, lamp)), lamp.r, lamp.g, lamp.b, stage === 1 ? 3.0 : 10.0, 2.2);
            } catch (e) {
                lightFailed = true;
                console.log("[ELS] drawLightWithRange failed: " + e);
            }
        }
    }
}

// Pattern step, every 130ms
setInterval(function() {
    patternTick++;
    if (useExtras) getELSTargets().forEach(updateExtras);
}, 130);

// Lights have to be drawn again every frame
addEventHandler("OnProcess", function(event, deltaTime) {
    getELSTargets().forEach(renderLights);
});

addCommandHandler("elsextras", function() {
    console.log("[ELS] Real vehicle extras are disabled to protect damage state; scripted ELS lights remain active.");
    message("[ELS] Vehicle extras disabled; scripted lights remain active.", toColour(0, 200, 255, 255));
});

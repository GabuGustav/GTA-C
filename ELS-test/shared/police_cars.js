"use strict";

function getModelHash(name) {
    let key = name.toLowerCase();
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

// GTA Connected's server vehicle creation path consumes a signed 32-bit model hash.
// Keep getModelHash() unsigned for hash comparisons/model-index lookups.
function getSignedModelHash(name) {
    return getModelHash(name) | 0;
}

const POLICE_CATALOG = [
    // True Independent Addon LAPD Crown Vics (loaded via liveMods, never overwrite base cars)
    { model: "lapd1", label: "2000 Crown Vic LAPD (Addon Var 1)",          category: "Addon LAPD", addon: true,  slicktop: false },
    { model: "lapd2", label: "2000 Crown Vic LAPD (Addon Var 2)",          category: "Addon LAPD", addon: true,  slicktop: false },
    { model: "lapd3", label: "2000 Crown Vic LAPD (Addon Var 3)",          category: "Addon LAPD", addon: true,  slicktop: false },
    { model: "lapd4", label: "2000 Crown Vic LAPD Slicktop (Addon Var 4)", category: "Addon LAPD", addon: true,  slicktop: true  },

    // Untouched base GTA IV police vehicles
    { model: "police",     label: "Police Cruiser",       category: "Base Game", addon: false, slicktop: false },
    { model: "police2",    label: "Police Patrol",        category: "Base Game", addon: false, slicktop: false },
    { model: "fbi",        label: "FIB Buffalo",          category: "Base Game", addon: false, slicktop: false },
    { model: "noose",      label: "NOOSE Cruiser",        category: "Base Game", addon: false, slicktop: false },
    { model: "polpatriot", label: "Police Patriot",       category: "Base Game", addon: false, slicktop: false },
    { model: "pstockade",  label: "Police Stockade",      category: "Base Game", addon: false, slicktop: false },
    { model: "nstockade",  label: "NOOSE Enforcer",        category: "Base Game", addon: false, slicktop: false }
];

const ELS_ALLOWED_MODELS = {};
for (let i = 0; i < POLICE_CATALOG.length; i++) {
    ELS_ALLOWED_MODELS[getModelHash(POLICE_CATALOG[i].model)] = true;
}

function isELSVehicle(veh) {
    if (!veh) return false;
    if (veh.modelIndex !== undefined && ELS_ALLOWED_MODELS[veh.modelIndex >>> 0]) {
        return true;
    }
    if (typeof natives !== "undefined" && typeof natives.isCarModel === "function") {
        for (let i = 0; i < POLICE_CATALOG.length; i++) {
            if (natives.isCarModel(veh, getSignedModelHash(POLICE_CATALOG[i].model))) return true;
        }
    }
    return false;
}

function isSlicktopVehicle(veh) {
    if (!veh) return false;
    for (let i = 0; i < POLICE_CATALOG.length; i++) {
        if (!POLICE_CATALOG[i].slicktop) continue;
        let hash = getModelHash(POLICE_CATALOG[i].model);
        if ((veh.modelIndex >>> 0) === hash) return true;
        if (typeof natives !== "undefined" && typeof natives.isCarModel === "function" &&
            natives.isCarModel(veh, getSignedModelHash(POLICE_CATALOG[i].model))) {
            return true;
        }
    }
    return false;
}

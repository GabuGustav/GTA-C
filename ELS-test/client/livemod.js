"use strict";

const DATA_MOD = "mods/lapd_pack";
const ASSET_FOLDER = "mods/lapd_pack/vehicles";

let isDataLoaded = false;
let isAssetsLoaded = false;
let started = false;

function verifyModelsAndReport() {
    // Request and keep addon models (lapd1-4) pinned in RAM
    for (let i = 0; i < POLICE_CATALOG.length; i++) {
        let entry = POLICE_CATALOG[i];
        if (!entry.addon) continue;

        let hash = getModelHash(entry.model);
        if (natives.isModelInCdimage(hash)) {
            natives.requestModel(hash);
        }
    }

    setTimeout(function() {
        let addonReady = false;
        for (let i = 0; i < POLICE_CATALOG.length; i++) {
            let entry = POLICE_CATALOG[i];
            if (!entry.addon) continue;

            let hash = getModelHash(entry.model);
            if (natives.hasModelLoaded(hash)) {
                addonReady = true;
            }
        }

        console.log("[LiveMod] Addon LAPD models pinned in RAM & ready: " + addonReady);
        triggerNetworkEvent("els:modelsReady", addonReady);
    }, 600);
}

function loadAssetsWithRetry(triesLeft) {
    if (isAssetsLoaded) return;

    isAssetsLoaded = gta.liveMods.loadAssets(ASSET_FOLDER) === true;
    console.log("[LiveMod] Assets (" + ASSET_FOLDER + ") -> " + isAssetsLoaded);

    if (isAssetsLoaded) {
        verifyModelsAndReport();
    } else if (triesLeft > 1) {
        setTimeout(function() {
            loadAssetsWithRetry(triesLeft - 1);
        }, 1500);
    } else {
        verifyModelsAndReport();
    }
}

function initLiveMods() {
    if (started) return;
    started = true;

    isAssetsLoaded = gta.liveMods.loadAssets(ASSET_FOLDER) === true;
    console.log("[LiveMod] Assets (" + ASSET_FOLDER + ") -> " + isAssetsLoaded);

    isDataLoaded = gta.liveMods.load(DATA_MOD) === true;
    console.log("[LiveMod] Data (" + DATA_MOD + ") -> " + isDataLoaded);

    verifyModelsAndReport();
}



addEventHandler("OnResourceReady", function(event, resource) {
    if (resource === thisResource) {
        initLiveMods();
    }
});

setInterval(function() {
    if (!started && thisResource.isReady) {
        initLiveMods();
    }
}, 500);

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;

    for (let i = 0; i < POLICE_CATALOG.length; i++) {
        if (POLICE_CATALOG[i].addon) {
            try {
                natives.markModelAsNoLongerNeeded(getModelHash(POLICE_CATALOG[i].model));
            } catch (e) {}
        }
    }

    if (isAssetsLoaded) {
        gta.liveMods.unloadAssets(ASSET_FOLDER);
        isAssetsLoaded = false;
    }
    if (isDataLoaded) {
        gta.liveMods.unload(DATA_MOD);
        isDataLoaded = false;
    }
    started = false;
});

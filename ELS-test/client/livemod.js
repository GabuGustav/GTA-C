"use strict";

const DATA_MOD = "mods/lapd_pack";
const ASSET_FOLDER = "mods/lapd_pack/vehicles";

let isDataLoaded = false;
let isAssetsLoaded = false;
let started = false;

function checkSingleModel(modelName) {
    let hash = getModelHash(modelName);
    let inCdimage = false;
    let inRam = false;

    try {
        inCdimage = natives.isModelInCdimage(hash) === true;
    } catch (e) {}

    try {
        inRam = natives.hasModelLoaded(hash) === true;
    } catch (e) {}

    return {
        model: modelName,
        hash: hash,
        inCdimage: inCdimage,
        inRam: inRam
    };
}

function verifyModelsAndReport() {
    // Request addon models so we can test whether they actually stream into RAM
    for (let i = 0; i < POLICE_CATALOG.length; i++) {
        let entry = POLICE_CATALOG[i];
        if (!entry.addon) continue;

        let hash = getModelHash(entry.model);
        try {
            if (natives.isModelInCdimage(hash) === true) {
                natives.requestModel(hash);
            }
        } catch (e) {}
    }

    // Wait 600ms, then audit and report every vehicle in POLICE_CATALOG individually
    setTimeout(function() {
        let addonCount = 0;
        let addonLoadedCount = 0;

        console.log("=== [LiveMod] Per-Vehicle CDIMAGE & Memory Audit ===");

        for (let i = 0; i < POLICE_CATALOG.length; i++) {
            let entry = POLICE_CATALOG[i];
            let status = checkSingleModel(entry.model);

            if (entry.addon) {
                addonCount++;
                if (status.inCdimage && status.inRam) {
                    addonLoadedCount++;
                }
            }

            let stateLabel = (status.inCdimage && status.inRam)
                ? "READY (CDIMAGE + RAM)"
                : (status.inCdimage ? "KNOWN (CDIMAGE only, not in RAM)" : "NOT RECOGNIZED");

            console.log(
                "[LiveMod] " + entry.model +
                " [" + entry.category + "]" +
                " | inCdimage=" + status.inCdimage +
                " | inRAM=" + status.inRam +
                " -> " + stateLabel
            );
        }

        // Only report true if all addon vehicles actually loaded into RAM
        let allAddonsReady = (addonCount > 0 && addonLoadedCount === addonCount);
        console.log("[LiveMod] Summary: " + addonLoadedCount + "/" + addonCount + " addon models loaded -> els:modelsReady = " + allAddonsReady);
        triggerNetworkEvent("els:modelsReady", allAddonsReady);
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

    // 1. Mount the .wft/.wtd vehicle assets FIRST
    loadAssetsWithRetry(4);
}

function loadAssetsWithRetry(triesLeft) {
    if (isAssetsLoaded) return;

    isAssetsLoaded = gta.liveMods.loadAssets(ASSET_FOLDER) === true;
    console.log("[LiveMod] Assets (" + ASSET_FOLDER + ") -> " + isAssetsLoaded);

    if (isAssetsLoaded) {
        // 2. Load content.dat + vehicles.ide AFTER assets are mounted
        isDataLoaded = gta.liveMods.load(DATA_MOD) === true;
        console.log("[LiveMod] Data (" + DATA_MOD + ") -> " + isDataLoaded);
        verifyModelsAndReport();
    } else if (triesLeft > 1) {
        setTimeout(function() {
            loadAssetsWithRetry(triesLeft - 1);
        }, 1500);
    } else {
        verifyModelsAndReport();
    }
}

// Restored /memtest command:
// - Run `/memtest` with no args to audit every vehicle in POLICE_CATALOG
// - Run `/memtest <modelName>` to test & stream a specific vehicle into RAM
addCommandHandler("memtest", function(command, params) {
    let target = (params || "").trim().toLowerCase();

    // Audit all vehicles in POLICE_CATALOG if no specific model name is given
    if (!target) {
        message("[MemTest] Auditing all " + POLICE_CATALOG.length + " catalog vehicles (see console for full list)...", toColour(0, 220, 255, 255));
        for (let i = 0; i < POLICE_CATALOG.length; i++) {
            let entry = POLICE_CATALOG[i];
            let s = checkSingleModel(entry.model);
            let line = "[MemTest] " + s.model + " | inCdimage=" + s.inCdimage + " | inRAM=" + s.inRam;
            console.log(line);
            if (entry.addon || i < 4) {
                message(line, s.inRam ? toColour(100, 255, 100, 255) : toColour(255, 180, 0, 255));
            }
        }
        return;
    }

    // Single-model deep check + requestModel test
    let before = checkSingleModel(target);
    let msgBefore = "[MemTest] '" + target + "' | inCdimage=" + before.inCdimage + " | inRAM(before)=" + before.inRam;
    console.log(msgBefore);
    message(msgBefore, toColour(0, 220, 255, 255));

    if (before.inCdimage && !before.inRam) {
        natives.requestModel(before.hash);
        setTimeout(function() {
            let after = checkSingleModel(target);
            let msgAfter = "[MemTest] '" + target + "' after requestModel -> inCdimage=" + after.inCdimage + " | inRAM=" + after.inRam;
            console.log(msgAfter);
            message(msgAfter, after.inRam ? toColour(100, 255, 100, 255) : toColour(255, 80, 80, 255));
        }, 500);
    }
});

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

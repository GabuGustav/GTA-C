"use strict";

/*
 * Liberty Network New UI System
 * Phase 1: display-only RML document.
 *
 * This bootstrap deliberately contains no input handlers or network events.
 * Those are introduced in later learning phases.
 */

var LNUI = LNUI || {};
LNUI.demoDocument = null;

function lnuiLog(message) {
    try {
        console.log("[LNUI] " + message);
    } catch (error) {
        // Logging must never prevent resource cleanup.
    }
}

function lnuiStart() {
    if (LNUI.demoDocument) {
        return;
    }

    if (typeof rml === "undefined" || !rml || typeof rml.loadDocument !== "function") {
        lnuiLog("RML API is unavailable; display example was not loaded.");
        return;
    }

    LNUI.demoDocument = rml.loadDocument("ui/examples/display.rml");

    if (!LNUI.demoDocument) {
        lnuiLog("Could not load ui/examples/display.rml.");
        return;
    }

    LNUI.demoDocument.show();
    lnuiLog("Display example loaded.");
}

function lnuiStop() {
    if (!LNUI.demoDocument) {
        return;
    }

    LNUI.demoDocument.close();
    LNUI.demoDocument = null;
    lnuiLog("Display example closed.");
}

addEventHandler("OnResourceStart", function (event, resource) {
    if (resource === thisResource) {
        lnuiStart();
    }
});

addEventHandler("OnResourceStop", function (event, resource) {
    if (resource === thisResource) {
        lnuiStop();
    }
});

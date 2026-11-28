"use strict";

/*
 * Liberty Network New UI System
 * Phase 1: displaying an RML document.
 *
 * This file intentionally stays small. The first lesson is document loading,
 * showing, hiding and closing. Interaction is introduced in a later phase.
 */
(function (root) {
    "use strict";

    root.LNUI = root.LNUI || {};
    var LNUI = root.LNUI;

    LNUI.version = "0.1.0";
    LNUI.state = {
        started: false,
        ready: false,
        displayDocument: null
    };

    function log(text) {
        try {
            console.log("[LNUI] " + text);
        } catch (e) {}
    }

    function showDisplayExample() {
        if (!LNUI.state.ready) {
            log("Client files are not ready yet. Try /lnui again shortly.");
            return false;
        }

        if (!LNUI.state.displayDocument) {
            try {
                LNUI.state.displayDocument = rml.loadDocument("UI/Examples/01-display.rml");
            } catch (e) {
                log("Could not load the display example: " + e.message);
                return false;
            }
        }

        if (!LNUI.state.displayDocument) {
            log("rml.loadDocument returned no document.");
            return false;
        }

        try {
            LNUI.state.displayDocument.show();
            log("Display example shown.");
            return true;
        } catch (e2) {
            log("Could not show the display example: " + e2.message);
            return false;
        }
    }

    function hideDisplayExample() {
        if (!LNUI.state.displayDocument) return false;

        try {
            LNUI.state.displayDocument.hide();
            log("Display example hidden.");
            return true;
        } catch (e) {
            log("Could not hide the display example: " + e.message);
            return false;
        }
    }

    function closeDisplayExample() {
        if (!LNUI.state.displayDocument) return false;

        try {
            LNUI.state.displayDocument.close();
            LNUI.state.displayDocument = null;
            log("Display example closed.");
            return true;
        } catch (e) {
            log("Could not close the display example: " + e.message);
            return false;
        }
    }

    LNUI.showDisplayExample = showDisplayExample;
    LNUI.hideDisplayExample = hideDisplayExample;
    LNUI.closeDisplayExample = closeDisplayExample;

    bindEventHandler("OnResourceStart", thisResource, function () {
        LNUI.state.started = true;
        log("Resource started. Waiting for client files to become ready.");
    });

    bindEventHandler("OnResourceReady", thisResource, function () {
        LNUI.state.ready = true;
        log("Client files are ready. Use /lnui to show the display example.");
    });

    bindEventHandler("OnResourceStop", thisResource, function () {
        closeDisplayExample();
        LNUI.state.ready = false;
        LNUI.state.started = false;
    });

    addCommandHandler("lnui", function () {
        showDisplayExample();
    });

    addCommandHandler("lnuihide", function () {
        hideDisplayExample();
    });

    addCommandHandler("lnuiclose", function () {
        closeDisplayExample();
    });

})(typeof globalThis !== "undefined" ? globalThis : this);

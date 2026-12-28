"use strict";

// Diagnostic only: tests whether client-side resource files survive reconnects
// and whether a locally stored installation token can be returned to the server.
// This token is an identifier, NOT an authentication secret.

const IDENTITY_PROBE_PATH = "client/identity_storage_probe.json";
let identityProbeStarted = false;

function createIdentityProbeToken() {
    return "els-test-" + Date.now().toString(36) + "-" +
        Math.floor(Math.random() * 0x7fffffff).toString(36);
}

function runIdentityStorageProbe() {
    if (identityProbeStarted) return;
    identityProbeStarted = true;

    let token = null;
    let created = false;
    const existingText = loadTextFile(IDENTITY_PROBE_PATH);

    if (existingText !== null && existingText.length > 0) {
        try {
            const existing = JSON.parse(existingText);
            if (existing && existing.schemaVersion === 1 &&
                typeof existing.installationToken === "string" &&
                /^[a-z0-9-]{16,96}$/i.test(existing.installationToken)) {
                token = existing.installationToken;
            }
        } catch (error) {
            console.log("[ELS Identity Probe] Existing client file is invalid JSON: " + error);
        }
    }

    if (token === null) {
        token = createIdentityProbeToken();
        created = true;

        const payload = JSON.stringify({
            schemaVersion: 1,
            installationToken: token
        }, null, 2);

        saveTextFile(IDENTITY_PROBE_PATH, payload);

        const writtenText = loadTextFile(IDENTITY_PROBE_PATH);
        if (writtenText === null) {
            console.log("[ELS Identity Probe] CLIENT FILE WRITE/READBACK FAILED.");
            return;
        }

        try {
            const written = JSON.parse(writtenText);
            if (!written || written.installationToken !== token) {
                console.log("[ELS Identity Probe] CLIENT FILE READBACK MISMATCH.");
                return;
            }
        } catch (error) {
            console.log("[ELS Identity Probe] Client file readback was invalid JSON: " + error);
            return;
        }
    }

    console.log("[ELS Identity Probe] Client token " + (created ? "created" : "loaded") +
        " | length=" + token.length +
        " | local_file=" + IDENTITY_PROBE_PATH);

    // The server must treat this value as untrusted client input.
    triggerNetworkEvent("els:identityStorageProbe", null, token);
}

addNetworkHandler("els:identityStorageProbeResult", function(playerKey, isNew) {
    console.log("[ELS Identity Probe] Server mapping received | player_key=" +
        playerKey + " | newly_created=" + isNew);
});

addEventHandler("OnResourceReady", function(event, resource) {
    if (resource === thisResource) runIdentityStorageProbe();
});

setTimeout(function() {
    if (!identityProbeStarted && thisResource.isReady) runIdentityStorageProbe();
}, 1500);

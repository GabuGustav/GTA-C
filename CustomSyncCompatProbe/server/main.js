/*
 * Custom Sync Compatibility Probe
 * Phase 1: client -> server -> all-clients relay.
 *
 * This resource intentionally does not inspect or mutate game entities.
 * It uses only documented custom network event APIs.
 */

const TAG = "[CustomSyncCompatProbe][SERVER]";
const EVENT_REQUEST = "customsynccompat:request";
const EVENT_RELAY = "customsynccompat:relay";

function log(message) {
    console.log(TAG + " " + message);
}

function safeClientValue(client, property) {
    try {
        return client ? client[property] : null;
    } catch (error) {
        return "READ_ERROR:" + String(error);
    }
}

addNetworkHandler(EVENT_REQUEST, function(client, label, episode, sequence) {
    const clientIndex = safeClientValue(client, "index");
    const clientName = safeClientValue(client, "name");

    log("REQUEST"
        + " senderIndex=" + String(clientIndex)
        + " senderName=" + String(clientName)
        + " label=" + String(label)
        + " episode=" + String(episode)
        + " sequence=" + String(sequence));

    if (typeof label !== "string" || label.length < 1 || label.length > 24) {
        log("REJECT reason=invalid-label");
        return;
    }

    if (!Number.isInteger(episode) || !Number.isInteger(sequence)) {
        log("REJECT reason=invalid-numeric-payload");
        return;
    }

    // Broadcast the server-observed sender identity and original payload.
    // A null target is documented to send to every connected client.
    triggerNetworkEvent(
        EVENT_RELAY,
        null,
        clientIndex,
        clientName,
        label,
        episode,
        sequence
    );

    log("RELAY_BROADCAST label=" + label + " sequence=" + sequence);
});

log("resource script loaded; waiting for " + EVENT_REQUEST);

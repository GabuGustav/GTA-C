/*
 * Custom Sync Compatibility Probe
 * Phase 1: client -> server -> all-clients relay.
 *
 * In each connected client, enter /synccompat A (or another short label).
 * This resource does not inspect or mutate game entities.
 */

const TAG = "[CustomSyncCompatProbe][CLIENT]";
const EVENT_REQUEST = "customsynccompat:request";
const EVENT_RELAY = "customsynccompat:relay";

let nextSequence = 1;

function log(message) {
    console.log(TAG + " " + message);
}

function readEpisode() {
    try {
        return gta.ivEpisode;
    } catch (error) {
        log("EPISODE_READ_ERROR " + String(error));
        return -1;
    }
}

addNetworkHandler(EVENT_RELAY, function(senderIndex, senderName, label, episode, sequence) {
    log("RELAY_RECEIVED"
        + " senderIndex=" + String(senderIndex)
        + " senderName=" + String(senderName)
        + " label=" + String(label)
        + " senderEpisode=" + String(episode)
        + " sequence=" + String(sequence));
});

addCommandHandler("synccompat", function(command, parameters) {
    const label = parameters.trim() || "unnamed";
    const episode = readEpisode();
    const sequence = nextSequence++;

    log("REQUEST_SEND"
        + " label=" + label
        + " localEpisode=" + String(episode)
        + " sequence=" + String(sequence));

    triggerNetworkEvent(EVENT_REQUEST, label, episode, sequence);
});

log("resource script loaded; use /synccompat <client-label> after connecting");

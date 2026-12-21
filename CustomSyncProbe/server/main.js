/*
 * CustomSync TBOGT Compatibility Probe
 * Read-only diagnostics. Server logs connected-client summaries only.
 * Detailed player/current-vehicle inspection is client-side via localPlayer.
 */
const PROBE_TAG = "[CustomSyncProbe][SERVER]";
const knownClients = Object.create(null);
function probeLog(message) { console.log(PROBE_TAG + " " + message); }
function describeValue(value) {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "object") { try { return JSON.stringify(value); } catch (error) { return Object.prototype.toString.call(value); } }
    return String(value);
}
function probeRead(label, getter) { try { return getter(); } catch (error) { probeLog(label + " ERROR = " + String(error)); return undefined; } }
function enumerateClients() {
    const clients = probeRead("getClients()", () => getClients());
    if (!Array.isArray(clients)) { probeLog("getClients did not return an array; enumeration aborted"); return []; }
    probeLog("connected client count=" + clients.length);
    clients.forEach((client, index) => {
        if (!client) { probeLog("client[" + index + "] unavailable"); return; }
        probeLog("client[" + index + "] index=" + describeValue(probeRead("client.index", () => client.index))
            + " name=" + describeValue(probeRead("client.name", () => client.name))
            + " ping=" + describeValue(probeRead("client.ping", () => client.ping))
            + " playerHandle=" + (probeRead("client.player", () => client.player) ? "present" : "absent"));
    });
    return clients;
}
function reconcileClientRegistry(reason) {
    const clients = enumerateClients();
    const current = Object.create(null);
    clients.forEach(client => {
        if (!client || client.index === undefined || client.index === null) return;
        const key = String(client.index); current[key] = client;
        if (!knownClients[key]) probeLog((reason === "resource-start" ? "registry seeded PRESENT" : "registry detected JOIN") + " index=" + key + " name=" + describeValue(client.name) + " reason=" + reason);
    });
    Object.keys(knownClients).forEach(key => {
        if (!current[key]) { const previous = knownClients[key]; probeLog("registry detected QUIT index=" + key + " name=" + describeValue(previous && previous.name) + " reason=" + reason); }
    });
    Object.keys(knownClients).forEach(key => { delete knownClients[key]; });
    Object.keys(current).forEach(key => { knownClients[key] = current[key]; });
    probeLog("registry count=" + Object.keys(knownClients).length);
}
function runServerProbe(reason) {
    probeLog("---- connected-client summary begin (" + reason + ") ----");
    probeLog("getClients typeof=" + typeof getClients);
    reconcileClientRegistry(reason);
    probeLog("vehicle detail inspection is restricted to client-side localPlayer.currentVehicle");
    probeLog("---- connected-client summary end ----");
}
addEventHandler("OnResourceStart", function(event, resource) { if (resource && resource.name === "CustomSyncProbe") { probeLog("resource started; summary-only connected-client scan follows"); runServerProbe("resource-start"); } });
// Observed GTAC convention: these lifecycle events have no client argument.
addEventHandler("OnPlayerJoined", function() { runServerProbe("OnPlayerJoined"); });
addEventHandler("OnPlayerQuit", function() { runServerProbe("OnPlayerQuit"); });
addEventHandler("OnPedSpawn", function() { probeLog("OnPedSpawn observed"); });
addEventHandler("OnAddIVNetworkEvent", function() { probeLog("OnAddIVNetworkEvent observed"); });
addNetworkHandler("syncprobe:reliable", function(client, ...payload) { probeLog("reliable request sender=" + describeValue(client ? client.name : null) + " payload=" + describeValue(payload)); triggerNetworkEvent("syncprobe:reliable:reply", client, ...payload); });
addNetworkHandler("syncprobe:unreliable", function(client, ...payload) { probeLog("unreliable request sender=" + describeValue(client ? client.name : null) + " payload=" + describeValue(payload)); triggerNetworkEvent("syncprobe:unreliable:reply", client, ...payload); });
addCommandHandler("syncprobe", function(command, parameters, client) { if (client && client.console !== true) return; probeLog("manual server probe requested"); runServerProbe("manual-command"); });

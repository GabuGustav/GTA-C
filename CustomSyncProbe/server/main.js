/*
 * CustomSync TBOGT Compatibility Probe
 * Read-only diagnostics. Does not alter player, vehicle, syncer, or damage state.
 *
 * Player discovery intentionally follows Liberty Network:
 *   - getClients() is the connected-client source.
 *   - OnPlayerJoined / OnPlayerQuit carry no client argument on this build.
 *   - Lifecycle is detected by diffing getClients() against this registry.
 */

const PROBE_TAG = "[CustomSyncProbe][SERVER]";
const knownClients = Object.create(null);

function probeLog(message) {
    console.log(PROBE_TAG + " " + message);
}

function describeValue(value) {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "object") {
        try { return JSON.stringify(value); }
        catch (error) { return Object.prototype.toString.call(value); }
    }
    return String(value);
}

function probeRead(label, getter) {
    try {
        const value = getter();
        probeLog(label + " = " + describeValue(value));
        return value;
    } catch (error) {
        probeLog(label + " ERROR = " + String(error));
        return undefined;
    }
}

function probeVehicle(vehicle, label) {
    if (!vehicle) return;
    probeLog(label + " handle received");
    probeRead(label + ".id", () => vehicle.id);
    probeRead(label + ".position", () => vehicle.position);
    probeRead(label + ".velocity", () => vehicle.velocity);
    probeRead(label + ".turnVelocity", () => vehicle.turnVelocity);
    probeRead(label + ".health", () => vehicle.health);
    probeRead(label + ".engine", () => vehicle.engine);
    probeRead(label + ".syncer", () => vehicle.syncer);
    probeRead(label + ".isSyncer", () => vehicle.isSyncer);
    probeRead(label + ".setSyncer typeof", () => typeof vehicle.setSyncer);
    probeRead(label + ".getOccupants typeof", () => typeof vehicle.getOccupants);
    probeRead(label + ".getOccupants()", () => {
        if (typeof vehicle.getOccupants !== "function") return "METHOD_UNAVAILABLE";
        const occupants = vehicle.getOccupants();
        return {
            isArray: Array.isArray(occupants),
            count: Array.isArray(occupants) ? occupants.length : -1,
            entries: Array.isArray(occupants) ? occupants.map((ped, i) => ({
                index: i,
                id: ped ? ped.id : null,
                type: ped ? ped.type : null
            })) : null
        };
    });
}

function probePlayer(player, label) {
    if (!player) {
        probeLog(label + " = null");
        return;
    }

    probeRead(label + ".id", () => player.id);
    probeRead(label + ".name", () => player.name);
    probeRead(label + ".position", () => player.position);
    probeRead(label + ".velocity", () => player.velocity);
    probeRead(label + ".health", () => player.health);
    probeRead(label + ".armour", () => player.armour);
    probeRead(label + ".weapon", () => player.weapon);
    const vehicle = probeRead(label + ".vehicle", () => player.vehicle);
    probeRead(label + ".seat", () => player.seat);
    probeRead(label + ".isEnteringVehicle", () => player.isEnteringVehicle);
    probeRead(label + ".isExitingVehicle", () => player.isExitingVehicle);
    probeRead(label + ".syncer", () => player.syncer);
    if (vehicle) probeVehicle(vehicle, label + ".vehicle");
}

function enumerateClients() {
    const clients = probeRead("getClients()", () => getClients());
    if (!Array.isArray(clients)) {
        probeLog("getClients did not return an array; enumeration aborted");
        return [];
    }

    probeLog("connected client count=" + clients.length);
    clients.forEach((client, index) => {
        if (!client) {
            probeLog("client[" + index + "] = null");
            return;
        }
        probeLog("client[" + index + "] index=" + probeRead("client[" + index + "].index", () => client.index)
            + " name=" + probeRead("client[" + index + "].name", () => client.name)
            + " ping=" + probeRead("client[" + index + "].ping", () => client.ping));
        const player = probeRead("client[" + index + "].player", () => client.player);
        if (player) probePlayer(player, "client[" + index + "].player");
    });
    return clients;
}

function reconcileClientRegistry(reason) {
    const clients = enumerateClients();
    const current = Object.create(null);

    clients.forEach(client => {
        if (!client || client.index === undefined || client.index === null) return;
        const key = String(client.index);
        current[key] = client;
        if (!knownClients[key]) {
            probeLog((reason === "resource-start" ? "registry seeded PRESENT" : "registry detected JOIN")
                + " index=" + key + " name=" + describeValue(client.name) + " reason=" + reason);
        }
    });

    Object.keys(knownClients).forEach(key => {
        if (!current[key]) {
            const previous = knownClients[key];
            probeLog("registry detected QUIT index=" + key + " name="
                + describeValue(previous && previous.name) + " reason=" + reason);
        }
    });

    Object.keys(knownClients).forEach(key => { delete knownClients[key]; });
    Object.keys(current).forEach(key => { knownClients[key] = current[key]; });
    probeLog("registry count=" + Object.keys(knownClients).length);
}

function runServerProbe(reason) {
    probeLog("---- capability scan begin (" + reason + ") ----");
    probeLog("runtime baseline expected: server 1.7.3 / network version 29 / TBOGT episode 2");
    probeRead("getClients typeof", () => typeof getClients);
    reconcileClientRegistry(reason);
    probeLog("---- capability scan end ----");
}

addEventHandler("OnResourceStart", function(event, resource) {
    if (resource && resource.name === "CustomSyncProbe") {
        probeLog("resource started; read-only connected-client scan follows");
        runServerProbe("resource-start");
    }
});

// Liberty Network's observed GTAC convention: these lifecycle events have
// zero arguments, so discover join/quit clients by diffing getClients().
addEventHandler("OnPlayerJoined", function() {
    runServerProbe("OnPlayerJoined");
});

addEventHandler("OnPlayerQuit", function() {
    runServerProbe("OnPlayerQuit");
});

addEventHandler("OnPedSpawn", function(event, ped) {
    probeLog("OnPedSpawn ped.id=" + probeRead("spawn ped.id", () => ped ? ped.id : null)
        + " ped.name=" + probeRead("spawn ped.name", () => ped ? ped.name : null)
        + " ped.type=" + probeRead("spawn ped.type", () => ped ? ped.type : null));
    // A spawn may happen after the client has joined; re-enumerate to inspect
    // the associated client.player handle without assuming event ordering.
    runServerProbe("OnPedSpawn");
});

addEventHandler("OnAddIVNetworkEvent", function(event, ...args) {
    probeLog("OnAddIVNetworkEvent rawArgs=" + describeValue(args)
        + " argTypes=" + describeValue(args.map(value => value === null ? "null" : typeof value)));
    // Intentionally do not cancel or relay native events.
});

addNetworkHandler("syncprobe:reliable", function(client, ...payload) {
    probeLog("reliable request sender=" + describeValue(client ? client.name : null)
        + " payload=" + describeValue(payload));
    triggerNetworkEvent("syncprobe:reliable:reply", client, ...payload);
});

addNetworkHandler("syncprobe:unreliable", function(client, ...payload) {
    probeLog("unreliable request sender=" + describeValue(client ? client.name : null)
        + " payload=" + describeValue(payload));
    triggerNetworkEvent("syncprobe:unreliable:reply", client, ...payload);
});

addCommandHandler("syncprobe", function(command, parameters, client) {
    if (client && client.console !== true) return;
    probeLog("manual server probe requested");
    runServerProbe("manual-command");
});

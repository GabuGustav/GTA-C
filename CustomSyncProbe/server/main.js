/*
 * CustomSync TBOGT Compatibility Probe
 * Read-only diagnostics. Does not alter player, vehicle, syncer, or damage state.
 */

const PROBE_TAG = "[CustomSyncProbe][SERVER]";

function probeLog(message) {
    console.log(PROBE_TAG + " " + message);
}

function describeValue(value) {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "object") {
        try {
            return JSON.stringify(value);
        } catch (error) {
            return Object.prototype.toString.call(value);
        }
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

function probePlayer(player, index) {
    if (!player) {
        probeLog("player[" + index + "] is null");
        return;
    }

    probeLog("player[" + index + "] id=" + probeRead("id", () => player.id)
        + " name=" + probeRead("name", () => player.name));

    const vehicle = probeRead("player[" + index + "].vehicle", () => player.vehicle);
    probeRead("player[" + index + "].seat", () => player.seat);
    probeRead("player[" + index + "].isEnteringVehicle", () => player.isEnteringVehicle);
    probeRead("player[" + index + "].isExitingVehicle", () => player.isExitingVehicle);
    probeRead("player[" + index + "].position", () => player.position);
    probeRead("player[" + index + "].velocity", () => player.velocity);
    probeRead("player[" + index + "].health", () => player.health);
    probeRead("player[" + index + "].armour", () => player.armour);
    probeRead("player[" + index + "].weapon", () => player.weapon);
    probeRead("player[" + index + "].syncer", () => player.syncer);

    if (vehicle) {
        probeVehicle(vehicle, "player[" + index + "].vehicle");
    }
}

function probeVehicle(vehicle, label) {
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

    probeRead(label + ".getOccupants()", () => {
        if (typeof vehicle.getOccupants !== "function") {
            return "METHOD_UNAVAILABLE";
        }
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

function runServerProbe() {
    probeLog("---- capability scan begin ----");
    probeLog("runtime baseline expected: server 1.7.3 / network version 29 / TBOGT episode 2");
    probeRead("getPlayers typeof", () => typeof getPlayers);

    const players = probeRead("getPlayers()", () => getPlayers());
    if (Array.isArray(players)) {
        probeLog("player count=" + players.length);
        players.forEach((player, index) => probePlayer(player, index));
    }

    probeLog("---- capability scan end ----");
}

addEventHandler("OnResourceStart", function(event, resource) {
    if (resource && resource.name === "CustomSyncProbe") {
        probeLog("resource started; read-only scan follows");
        runServerProbe();
    }
});

addEventHandler("OnPlayerConnect", function(event, ip) {
    probeLog("OnPlayerConnect ip=" + describeValue(ip));
});

addEventHandler("OnPlayerQuit", function(event, client) {
    probeLog("OnPlayerQuit client=" + probeRead("quit client.name", () => client ? client.name : null));
});

addEventHandler("OnPedSpawn", function(event, ped) {
    probeLog("OnPedSpawn ped.id=" + probeRead("spawn ped.id", () => ped ? ped.id : null)
        + " ped.name=" + probeRead("spawn ped.name", () => ped ? ped.name : null)
        + " ped.type=" + probeRead("spawn ped.type", () => ped ? ped.type : null));
});

addEventHandler("OnPlayerJoin", function(event, client) {
    probeLog("OnPlayerJoin client=" + probeRead("client.name", () => client.name)
        + " (connection in progress; player enumeration may not be populated yet)");
    runServerProbe();
});

addEventHandler("OnPlayerJoined", function(event, client) {
    probeLog("OnPlayerJoined client=" + probeRead("client.name", () => client.name));
    const joinedPlayer = probeRead("joined client.player", () => client ? client.player : null);
    if (joinedPlayer) probePlayer(joinedPlayer, "joined-client");
    runServerProbe();
});

addEventHandler("OnPedEnterVehicle", function(event) {
    const args = Array.prototype.slice.call(arguments, 1);
    probeLog("OnPedEnterVehicle args=" + describeValue(args));
});

addEventHandler("OnPedExitVehicle", function(event) {
    const args = Array.prototype.slice.call(arguments, 1);
    probeLog("OnPedExitVehicle args=" + describeValue(args));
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
    if (client && client.console !== true) {
        return;
    }
    probeLog("manual server probe requested");
    runServerProbe();
});

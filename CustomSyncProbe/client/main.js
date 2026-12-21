/*
 * CustomSync TBOGT Compatibility Probe
 * Read-only diagnostics. Does not alter local player or vehicle state.
 */

const PROBE_TAG = "[CustomSyncProbe][CLIENT]";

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

function probeVehicle(vehicle, index) {
    if (!vehicle) return;
    const label = "vehicle[" + index + "]";
    probeLog(label + " id=" + probeRead(label + ".id", () => vehicle.id));
    probeRead(label + ".position", () => vehicle.position);
    probeRead(label + ".velocity", () => vehicle.velocity);
    probeRead(label + ".turnVelocity", () => vehicle.turnVelocity);
    probeRead(label + ".health", () => vehicle.health);
    probeRead(label + ".engine", () => vehicle.engine);
    probeRead(label + ".syncer", () => vehicle.syncer);
    probeRead(label + ".isSyncer", () => vehicle.isSyncer);

    probeRead(label + ".getOccupants()", () => {
        if (typeof vehicle.getOccupants !== "function") {
            return "METHOD_UNAVAILABLE";
        }
        const occupants = vehicle.getOccupants();
        return {
            isArray: Array.isArray(occupants),
            count: Array.isArray(occupants) ? occupants.length : -1
        };
    });
}

function runClientProbe() {
    probeLog("---- capability scan begin ----");
    probeLog("runtime baseline expected: latest client (official download currently 1.10.2) / network version 29 / TBOGT episode 2");

    const player = probeRead("localPlayer", () => localPlayer);
    if (player) {
        probeRead("localPlayer.id", () => player.id);
        probeRead("localPlayer.name", () => player.name);
        probeRead("localPlayer.position", () => player.position);
        probeRead("localPlayer.velocity", () => player.velocity);
        probeRead("localPlayer.health", () => player.health);
        probeRead("localPlayer.armour", () => player.armour);
        probeRead("localPlayer.weapon", () => player.weapon);
        probeRead("localPlayer.vehicle", () => player.vehicle);
        probeRead("localPlayer.seat", () => player.seat);
        probeRead("localPlayer.isEnteringVehicle", () => player.isEnteringVehicle);
        probeRead("localPlayer.isExitingVehicle", () => player.isExitingVehicle);
        probeRead("localPlayer.syncer", () => player.syncer);
    }

    probeRead("getVehicles typeof", () => typeof getVehicles);
    const vehicles = probeRead("getVehicles()", () => getVehicles());
    if (Array.isArray(vehicles)) {
        probeLog("vehicle count=" + vehicles.length);
        vehicles.slice(0, 10).forEach((vehicle, index) => probeVehicle(vehicle, index));
        if (vehicles.length > 10) {
            probeLog("vehicle scan capped at 10 of " + vehicles.length);
        }
    }

    probeLog("---- capability scan end ----");
}

addEventHandler("OnResourceStart", function(event, resource) {
    if (resource && resource.name === "CustomSyncProbe") {
        probeLog("resource started; read-only scan follows");
        runClientProbe();
        triggerNetworkEvent("syncprobe:reliable", null, "probe-1", 1);
        triggerNetworkEventUnreliable("syncprobe:unreliable", null, "probe-1", 2);
    }
});

addEventHandler("OnPedEnteringVehicle", function(event) {
    probeLog("OnPedEnteringVehicle args=" + describeValue(Array.prototype.slice.call(arguments, 1)));
});
addEventHandler("OnPedEnteredVehicle", function(event) {
    probeLog("OnPedEnteredVehicle args=" + describeValue(Array.prototype.slice.call(arguments, 1)));
});
addEventHandler("OnPedExitingVehicle", function(event) {
    probeLog("OnPedExitingVehicle args=" + describeValue(Array.prototype.slice.call(arguments, 1)));
});
addEventHandler("OnPedExitedVehicle", function(event) {
    probeLog("OnPedExitedVehicle args=" + describeValue(Array.prototype.slice.call(arguments, 1)));
});
addEventHandler("OnPedEnterVehicle", function(event) {
    probeLog("OnPedEnterVehicle args=" + describeValue(Array.prototype.slice.call(arguments, 1)));
});
addEventHandler("OnPedExitVehicle", function(event) {
    probeLog("OnPedExitVehicle args=" + describeValue(Array.prototype.slice.call(arguments, 1)));
});

addEventHandler("OnAddIVNetworkEvent", function(event, client, type, name, data1, data2) {
    probeLog("OnAddIVNetworkEvent type=" + describeValue(type)
        + " name=" + describeValue(name)
        + " data1=" + describeValue(data1)
        + " data2=" + describeValue(data2));
});

addNetworkHandler("syncprobe:reliable:reply", function(token, sequence) {
    probeLog("reliable round-trip reply token=" + describeValue(token)
        + " sequence=" + describeValue(sequence));
});
addNetworkHandler("syncprobe:unreliable:reply", function(token, sequence) {
    probeLog("unreliable round-trip reply token=" + describeValue(token)
        + " sequence=" + describeValue(sequence));
});

addCommandHandler("syncprobe", function(command, parameters) {
    probeLog("manual probe requested");
    runClientProbe();
    triggerNetworkEvent("syncprobe:reliable", null, "manual-probe", 3);
    triggerNetworkEventUnreliable("syncprobe:unreliable", null, "manual-probe", 4);
});

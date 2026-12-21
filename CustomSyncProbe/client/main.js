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

function probeVector(label, vector) {
    if (!vector) {
        probeLog(label + " = " + describeValue(vector));
        return;
    }
    probeRead(label + ".x", () => vector.x);
    probeRead(label + ".y", () => vector.y);
    probeRead(label + ".z", () => vector.z);
}

function probeCurrentVehicle(vehicle) {
    const label = "playerVehicle";
    if (!vehicle) {
        probeLog(label + " = unavailable");
        return;
    }

    probeRead(label + ".id", () => vehicle.id);
    probeRead(label + ".type", () => vehicle.type);
    probeRead(label + ".isType(ELEMENT_VEHICLE)", () =>
        typeof vehicle.isType === "function"
            ? vehicle.isType(ELEMENT_VEHICLE)
            : "METHOD_UNAVAILABLE");
    probeVector(label + ".position", probeRead(label + ".position", () => vehicle.position));
    probeVector(label + ".velocity", probeRead(label + ".velocity", () => vehicle.velocity));
    probeVector(label + ".turnVelocity", probeRead(label + ".turnVelocity", () => vehicle.turnVelocity));
    probeRead(label + ".health", () => vehicle.health);
    probeRead(label + ".engine", () => vehicle.engine);
    probeRead(label + ".syncer", () => vehicle.syncer);
    probeRead(label + ".isSyncer", () => vehicle.isSyncer);
    probeRead(label + ".model", () => vehicle.model);

    probeRead(label + ".native.getCarModel", () => {
        if (typeof natives === "undefined" || !natives || typeof natives.getCarModel !== "function") {
            return "NATIVE_UNAVAILABLE";
        }
        return natives.getCarModel(vehicle);
    });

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
        probeVector("localPlayer.position", probeRead("localPlayer.position", () => player.position));
        probeVector("localPlayer.velocity", probeRead("localPlayer.velocity", () => player.velocity));
        probeRead("localPlayer.health", () => player.health);
        probeRead("localPlayer.armour", () => player.armour);
        probeRead("localPlayer.weapon", () => player.weapon);

        const currentVehicle = probeRead("localPlayer.vehicle", () => player.vehicle);
        if (currentVehicle) {
            probeCurrentVehicle(currentVehicle);
        } else {
            probeLog("playerVehicle = player is not currently in a vehicle");
        }

        probeRead("localPlayer.seat", () => player.seat);
        probeRead("localPlayer.isEnteringVehicle", () => player.isEnteringVehicle);
        probeRead("localPlayer.isExitingVehicle", () => player.isExitingVehicle);
        probeRead("localPlayer.syncer", () => player.syncer);
        probeRead("localPlayer.type", () => player.type);
        probeRead("localPlayer.isType", () =>
            typeof player.isType === "function"
                ? player.isType(ELEMENT_PLAYER)
                : "METHOD_UNAVAILABLE");
    }

    probeRead("natives typeof", () => typeof natives);
    probeRead("natives.getCarModel typeof", () =>
        typeof natives !== "undefined" && natives ? typeof natives.getCarModel : "NATIVES_UNAVAILABLE");
    probeRead("natives.getVehicleFromNetworkId typeof", () =>
        typeof natives !== "undefined" && natives ? typeof natives.getVehicleFromNetworkId : "NATIVES_UNAVAILABLE");

    probeLog("other vehicles: not enumerated (no radius scan)");
    probeLog("---- capability scan end ----");
}

addEventHandler("OnResourceStart", function(event, resource) {
    if (resource && resource.name === "CustomSyncProbe") {
        probeLog("resource started; read-only player/current-vehicle scan follows");
        runClientProbe();
        triggerNetworkEvent("syncprobe:reliable", null, "probe-1", 1);
        triggerNetworkEventUnreliable("syncprobe:unreliable", null, "probe-1", 2);
    }
});

addEventHandler("OnPedSpawn", function(event, ...args) {
    probeLog("OnPedSpawn rawArgs=" + describeValue(args));
});

addEventHandler("OnAddIVNetworkEvent", function(event, ...args) {
    probeLog("OnAddIVNetworkEvent rawArgs=" + describeValue(args)
        + " argTypes=" + describeValue(args.map(value => value === null ? "null" : typeof value)));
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

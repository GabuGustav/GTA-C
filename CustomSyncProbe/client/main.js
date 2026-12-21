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

function describePed(ped) {
    if (ped === null) return "null";
    if (ped === undefined) return "undefined";
    return {
        id: probeRead("occupant.id", () => ped.id),
        type: probeRead("occupant.type", () => ped.type),
        name: probeRead("occupant.name", () => ped.name)
    };
}

function probeVehicle(vehicle, index) {
    if (!vehicle) return;
    const label = "vehicle[" + index + "]";
    probeRead(label + ".id", () => vehicle.id);
    probeRead(label + ".type", () => vehicle.type);
    probeRead(label + ".isType(ELEMENT_VEHICLE)", () => typeof vehicle.isType === "function" ? vehicle.isType(ELEMENT_VEHICLE) : "METHOD_UNAVAILABLE");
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

    // Test the object API used by test/client/taxipassenger.js.
    probeRead(label + ".getOccupant typeof", () => typeof vehicle.getOccupant);
    if (typeof vehicle.getOccupant === "function") {
        for (let seat = 0; seat <= 7; seat++) {
            probeRead(label + ".getOccupant(" + seat + ")", () => {
                const ped = vehicle.getOccupant(seat);
                if (ped === null || ped === undefined) return ped;
                return {
                    id: ped.id,
                    type: ped.type,
                    name: ped.name
                };
            });
        }
    } else {
        probeLog(label + ".getOccupant = METHOD_UNAVAILABLE");
    }

    // Inspect the aggregate occupant API and its actual entries.
    probeRead(label + ".getOccupants typeof", () => typeof vehicle.getOccupants);
    if (typeof vehicle.getOccupants === "function") {
        probeRead(label + ".getOccupants()", () => {
            const occupants = vehicle.getOccupants();
            if (!Array.isArray(occupants)) {
                return { isArray: false, returnedType: typeof occupants, value: describeValue(occupants) };
            }
            return {
                isArray: true,
                count: occupants.length,
                entries: occupants.map((ped, seat) => ({
                    seat: seat,
                    id: ped ? ped.id : null,
                    type: ped ? ped.type : null,
                    name: ped ? ped.name : null
                }))
            };
        });
    } else {
        probeLog(label + ".getOccupants = METHOD_UNAVAILABLE");
    }

    // Compare the native driver lookup with indexed seat zero.
    probeRead(label + ".native.getDriverOfCar typeof", () =>
        typeof natives !== "undefined" && natives ? typeof natives.getDriverOfCar : "NATIVES_UNAVAILABLE");
    if (typeof natives !== "undefined" && natives && typeof natives.getDriverOfCar === "function") {
        probeRead(label + ".native.getDriverOfCar()", () => {
            const driver = natives.getDriverOfCar(vehicle);
            return driver ? { id: driver.id, type: driver.type, name: driver.name } : driver;
        });
    }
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
        if (currentVehicle) probeVehicle(currentVehicle, "localPlayer.vehicle");
        probeRead("localPlayer.seat", () => player.seat);
        probeRead("localPlayer.isEnteringVehicle", () => player.isEnteringVehicle);
        probeRead("localPlayer.isExitingVehicle", () => player.isExitingVehicle);
        probeRead("localPlayer.syncer", () => player.syncer);
        probeRead("localPlayer.type", () => player.type);
        probeRead("localPlayer.isType", () => typeof player.isType === "function" ? player.isType(ELEMENT_PLAYER) : "METHOD_UNAVAILABLE");
    }

    probeRead("natives typeof", () => typeof natives);
    probeRead("natives.getCarModel typeof", () =>
        typeof natives !== "undefined" && natives ? typeof natives.getCarModel : "NATIVES_UNAVAILABLE");
    probeRead("natives.getVehicleFromNetworkId typeof", () =>
        typeof natives !== "undefined" && natives ? typeof natives.getVehicleFromNetworkId : "NATIVES_UNAVAILABLE");

    probeRead("getVehicles typeof", () => typeof getVehicles);
    const vehicles = probeRead("getVehicles()", () => getVehicles());
    if (Array.isArray(vehicles)) {
        probeLog("vehicle count=" + vehicles.length);
        vehicles.forEach((vehicle, index) => probeVehicle(vehicle, index));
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

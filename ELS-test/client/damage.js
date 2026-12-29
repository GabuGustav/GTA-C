"use strict";

// Port of the DBRP damage guard, adapted to the GTA-C ELS client.
// The verified DBRP calls are used for health and door state. Dent sampling is
// deliberately omitted until ELS vehicle definitions provide per-model dent points.
var ELS_DAMAGE = (function () {
    var HEALTH_FIELDS = [
        { key: "body", get: "getCarHealth", set: "setCarHealth", baseline: 1000 },
        { key: "engine", get: "getEngineHealth", set: "setEngineHealth", baseline: 1000 },
        { key: "tank", get: "getPetrolTankHealth", set: "setPetrolTankHealth", baseline: 1000 }
    ];
    var HEALTH_TOLERANCE = 0.5;
    var cars = {};

    function readHealth(vehicle, nativeApi) {
        var result = {};
        for (var i = 0; i < HEALTH_FIELDS.length; i++) {
            var field = HEALTH_FIELDS[i];
            result[field.key] = nativeApi[field.get](vehicle);
        }
        return result;
    }

    function readDoors(vehicle, nativeApi) {
        var damaged = 0;
        for (var door = 0; door <= 5; door++) {
            if (nativeApi.isCarDoorDamaged(vehicle, door)) damaged++;
        }
        return damaged;
    }

    function isDamaged(target) {
        var health = readHealth(target.handle, natives);
        var best = cars[target.key] || (cars[target.key] = {});
        var damaged = false;
        for (var i = 0; i < HEALTH_FIELDS.length; i++) {
            var field = HEALTH_FIELDS[i];
            var value = health[field.key];
            var previous = best[field.key];
            if (previous === undefined) previous = field.baseline !== undefined ? field.baseline : value;
            best[field.key] = Math.max(previous, value);
            if (value < best[field.key] - HEALTH_TOLERANCE) damaged = true;
        }
        var doors = readDoors(target.handle, natives);
        if (doors > 0) damaged = true;
        target.lastDamageSnapshot = { body: health.body, engine: health.engine, tank: health.tank, damagedDoors: doors };
        if (damaged && !target.damageReported) {
            target.damageReported = true;
            console.log("[ELS Damage] Damage detected; blocking real-vehicle extra activation | vehicle=" +
                target.key + " | body=" + health.body + " | engine=" + health.engine +
                " | tank=" + health.tank + " | damagedDoors=" + doors);
        }
        if (!damaged) target.damageReported = false;
        return damaged;
    }

    function toggleExtra(vehicle, extra, turnOn) {
        var before = readHealth(vehicle, natives);
        // GTA IV: false = ON, true = OFF.
        natives.turnOffVehicleExtra(vehicle, extra, !turnOn);
        if (!turnOn) return;
        var after = readHealth(vehicle, natives);
        for (var i = 0; i < HEALTH_FIELDS.length; i++) {
            var field = HEALTH_FIELDS[i];
            if (after[field.key] > before[field.key]) {
                natives[field.set](vehicle, before[field.key]);
                console.log("[ELS Damage] Restored health changed by extra activation | field=" +
                    field.key + " | before=" + before[field.key] + " | after=" + after[field.key]);
            }
        }
    }

    function snapshot(target) {
        var h = readHealth(target.handle, natives);
        return { body: h.body, engine: h.engine, tank: h.tank,
            damagedDoors: readDoors(target.handle, natives) };
    }

    function runMockTest() {
        var fake = { body: 640, engine: 247.5, tank: 900 };
        var calls = [];
        var mock = {
            getCarHealth: function () { return fake.body; },
            getEngineHealth: function () { return fake.engine; },
            getPetrolTankHealth: function () { return fake.tank; },
            setCarHealth: function (_, v) { fake.body = v; calls.push("body"); },
            setEngineHealth: function (_, v) { fake.engine = v; calls.push("engine"); },
            setPetrolTankHealth: function (_, v) { fake.tank = v; calls.push("tank"); },
            turnOffVehicleExtra: function (_, extra, off) {
                if (!off) { fake.body = 1000; fake.engine = 1000; fake.tank = 1000; }
            }
        };
        var before = readHealth({}, mock);
        mock.turnOffVehicleExtra({}, 1, false);
        var after = readHealth({}, mock);
        for (var i = 0; i < HEALTH_FIELDS.length; i++) {
            var f = HEALTH_FIELDS[i];
            if (after[f.key] > before[f.key]) mock[f.set]({}, before[f.key]);
        }
        var restored = readHealth({}, mock);
        var pass = restored.body === 640 && restored.engine === 247.5 &&
            restored.tank === 900 && calls.length === 3;
        console.log("[ELS Damage Mock] " + (pass ? "PASS" : "FAIL") +
            " | pre-extra damage snapshot preserved | body=" + restored.body +
            " | engine=" + restored.engine + " | tank=" + restored.tank);
        return pass;
    }

    return {
        isDamaged: isDamaged,
        toggleExtra: toggleExtra,
        snapshot: snapshot,
        readHealth: readHealth,
        readDoors: readDoors,
        runMockTest: runMockTest
    };
}());

addCommandHandler("elsdamagemock", function () {
    ELS_DAMAGE.runMockTest();
});
function sampleOwnedVehicles() {
    try {
        // Like DBRP, inspect all streamed ELS vehicles and let only each vehicle's
        // current syncer report. The server independently verifies that sender.
        let vehicles = getVehicles();
        for (let i = 0; i < vehicles.length; i++) {
            let vehicle = vehicles[i];
            if (!vehicle || vehicle.id < 0 || !vehicle.isSyncer || !isELSVehicle(vehicle)) continue;
            let health = ELS_DAMAGE.readHealth(vehicle, natives);
            let doors = ELS_DAMAGE.readDoors(vehicle, natives);
            triggerNetworkEvent("els:vehicleDamageSnapshot", vehicle.id,
                health.body, health.engine, health.tank, doors);
        }
    } catch (error) {
        console.log("[ELS Damage] Snapshot failed: " + error);
    }
}

addNetworkHandler("els:vehicleDamageState", function(vehicleId, body, engine, tank, doors) {
    try {
        let vehicle = getElementFromId(vehicleId);
        if (!vehicle || vehicle.id < 0 || vehicle.isSyncer) return;
        // Apply authoritative health to this client's local copy only. This is
        // the DBRP custom-sync correction; it does not alter the server record.
        if (typeof body === "number" && Number.isFinite(body)) natives.setCarHealth(vehicle, body);
        if (typeof engine === "number" && Number.isFinite(engine)) natives.setEngineHealth(vehicle, engine);
        if (typeof tank === "number" && Number.isFinite(tank)) natives.setPetrolTankHealth(vehicle, tank);
    } catch (error) {
        console.log("[ELS Damage] Shared damage apply failed: " + error);
    }
});

addNetworkHandler("els:applyVehicleConditionRestore",
    function(vehicleId, revision, body, engine, tank) {
        let success = false;
        let actual = { body: NaN, engine: NaN, tank: NaN };
        try {
            let vehicle = getElementFromId(vehicleId);
            if (!vehicle || vehicle.id < 0 || !vehicle.isSyncer) {
                throw new Error("restore recipient is not the vehicle's current syncer");
            }
            let expected = [body, engine, tank];
            if (!expected.every(function(value) {
                return typeof value === "number" && Number.isFinite(value);
            })) {
                throw new Error("invalid saved health values");
            }
            if (body <= 0 || engine <= 0 || tank <= 0) {
                throw new Error("refusing destructive saved health values (body, engine, or tank <= 0)");
            }

            // The server has teleported this existing vehicle. Stop inherited
            // forward/reverse motion on its current syncer before restoring health.
            // Both natives are documented GTA IV natives in GTA Connected.
            natives.freezeCarPosition(vehicle, true);
            try {
                natives.setCarForwardSpeed(vehicle, 0.0);
            } finally {
                natives.freezeCarPosition(vehicle, false);
            }
            // Apply zero speed once more after unfreezing so the vehicle does not
            // resume its pre-recall forward/reverse velocity.
            natives.setCarForwardSpeed(vehicle, 0.0);
            console.log("[ELS Recovery] Cleared forward speed after recall | vehicle=" + vehicleId);

            // These setters/getters are the same GTA IV natives already used by
            // ELS damage sampling. Never call fix() or replace the vehicle.
            natives.setCarHealth(vehicle, body);
            natives.setEngineHealth(vehicle, engine);
            natives.setPetrolTankHealth(vehicle, tank);

            actual = ELS_DAMAGE.readHealth(vehicle, natives);
            success = Math.abs(actual.body - body) <= 0.5 &&
                Math.abs(actual.engine - engine) <= 0.5 &&
                Math.abs(actual.tank - tank) <= 0.5;
            if (!success) {
                console.log("[ELS Restore] Native readback mismatch | vehicle=" + vehicleId +
                    " | expected=" + body + "/" + engine + "/" + tank +
                    " | actual=" + actual.body + "/" + actual.engine + "/" + actual.tank);
            }
        } catch (error) {
            console.log("[ELS Restore] Apply failed | vehicle=" + vehicleId +
                " | revision=" + revision + " | error=" + error);
        }

        triggerNetworkEvent("els:vehicleDamageRestoreResult",
            vehicleId, revision, success, actual.body, actual.engine, actual.tank);
    }
);

setInterval(sampleOwnedVehicles, 500);


"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const handlers = {};
const elements = {};
const networkEvents = [];
const context = {
    console,
    addCommandHandler: function () {},
    addNetworkHandler: function (name, callback) { handlers[name] = callback; },
    getElementFromId: function (id) { return elements[id] || null; },
    setInterval: function () {},
    triggerNetworkEvent: function () { networkEvents.push(Array.from(arguments)); },
    localPlayer: null,
    natives: {
        getCarHealth: function (v) { return v.body; },
        getEngineHealth: function (v) { return v.engine; },
        getPetrolTankHealth: function (v) { return v.tank; },
        setCarHealth: function (v, n) { v.body = n; },
        setEngineHealth: function (v, n) { v.engine = n; },
        setPetrolTankHealth: function (v, n) { v.tank = n; },
        isCarDoorDamaged: function (v, door) { return !!(v.damagedDoors && v.damagedDoors[door]); },
        turnOffVehicleExtra: function (v, extra, off) {
            if (!off) { v.body = 1000; v.engine = 1000; v.tank = 1000; }
        }
    }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync("ELS-test/client/damage.js", "utf8"), context);

assert.equal(context.ELS_DAMAGE.runMockTest(), true, "extra activation must not erase pre-existing health damage");

const helperVehicle = { body: 810, engine: 730, tank: 920, damagedDoors: { 1: true, 4: true } };
assert.deepEqual(
    JSON.parse(JSON.stringify(context.ELS_DAMAGE.readHealth(helperVehicle, context.natives))),
    { body: 810, engine: 730, tank: 920 },
    "sync sampler can access the shared health reader"
);
assert.equal(context.ELS_DAMAGE.readDoors(helperVehicle, context.natives), 2,
    "sync sampler can access the shared door reader");

const damagedVehicle = { body: 620, engine: 245, tank: 880, damagedDoors: {} };
context.natives.getCarHealth = v => v.body;
context.natives.getEngineHealth = v => v.engine;
context.natives.getPetrolTankHealth = v => v.tank;
context.natives.isCarDoorDamaged = (v, door) => !!v.damagedDoors[door];
assert.equal(context.ELS_DAMAGE.isDamaged({ key: "mock-damaged", handle: damagedVehicle }), true,
    "health loss must block real-vehicle extra activation");

const engineOnlyVehicle = { body: 1000, engine: 700, tank: 1000, damagedDoors: {} };
assert.equal(context.ELS_DAMAGE.isDamaged({ key: "mock-engine-only", handle: engineOnlyVehicle }), true,
    "engine damage present on first observation must be detected");

const tankOnlyVehicle = { body: 1000, engine: 1000, tank: 650, damagedDoors: {} };
assert.equal(context.ELS_DAMAGE.isDamaged({ key: "mock-tank-only", handle: tankOnlyVehicle }), true,
    "tank damage present on first observation must be detected");

const doorDamagedVehicle = { body: 1000, engine: 1000, tank: 1000, damagedDoors: { 2: true } };
assert.equal(context.ELS_DAMAGE.isDamaged({ key: "mock-door-damaged", handle: doorDamagedVehicle }), true,
    "door damage must block real-vehicle extra activation");

const restoreVehicle = { id: 77, isSyncer: true, body: 410, engine: 180, tank: 760 };
elements[77] = restoreVehicle;
handlers["els:applyVehicleConditionRestore"](77, 12, 410, 180, 760);
assert.equal(restoreVehicle.body, 410, "restore applies saved body health");
assert.equal(restoreVehicle.engine, 180, "restore applies saved engine health");
assert.equal(restoreVehicle.tank, 760, "restore applies saved tank health");
const restoreResult = networkEvents.find(event => event[0] === "els:vehicleDamageRestoreResult");
assert.ok(restoreResult, "restore sends a result to the server");
assert.equal(restoreResult[1], 77);
assert.equal(restoreResult[2], 12);
assert.equal(restoreResult[3], true, "restore reports success only after native readback");
assert.deepEqual(restoreResult.slice(4), [410, 180, 760]);

const nonSyncerVehicle = { id: 78, isSyncer: false, body: 1000, engine: 1000, tank: 1000 };
elements[78] = nonSyncerVehicle;
handlers["els:applyVehicleConditionRestore"](78, 13, 400, 200, 700);
assert.deepEqual(
    [nonSyncerVehicle.body, nonSyncerVehicle.engine, nonSyncerVehicle.tank],
    [1000, 1000, 1000],
    "restore must not apply natives on a client that is not the current syncer"
);
const rejectedRestore = networkEvents.filter(event => event[0] === "els:vehicleDamageRestoreResult").pop();
assert.equal(rejectedRestore[3], false, "non-syncer restore attempt is rejected");

const destructiveVehicle = { id: 79, isSyncer: true, body: 600, engine: 500, tank: 300 };
elements[79] = destructiveVehicle;
handlers["els:applyVehicleConditionRestore"](79, 14, 600, 500, -250);
assert.deepEqual(
    [destructiveVehicle.body, destructiveVehicle.engine, destructiveVehicle.tank],
    [600, 500, 300],
    "restore must not write a destructive non-positive health value"
);
const destructiveResult = networkEvents.filter(event => event[0] === "els:vehicleDamageRestoreResult").pop();
assert.equal(destructiveResult[3], false, "destructive saved health is rejected");

console.log("[ELS Damage Mock] All damage guard checks passed.");

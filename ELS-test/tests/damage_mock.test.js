"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = {
    console,
    addCommandHandler: function () {},
    addNetworkHandler: function () {},
    getElementFromId: function () { return null; },
    setInterval: function () {},
    triggerNetworkEvent: function () {},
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

console.log("[ELS Damage Mock] All damage guard checks passed.");

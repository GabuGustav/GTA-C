"use strict";

var Test = Test || {};
Test.API = Test.API || {};

// ==========================================
// PED TYPES
// ==========================================

const pedTypeHex = {
    0x00: "PED_TYPE_PLAYER",
    0x01: "PED_TYPE_CIVMALE",
    0x02: "PED_TYPE_CIVFEMALE",
    0x03: "PED_TYPE_COP",
    0x04: "PED_TYPE_GANG1",
    0x05: "PED_TYPE_GANG2",
    0x06: "PED_TYPE_GANG3",
    0x07: "PED_TYPE_GANG4",
    0x08: "PED_TYPE_GANG5",
    0x09: "PED_TYPE_GANG6",
    0x0A: "PED_TYPE_GANG7",
    0x0B: "PED_TYPE_GANG8",
    0x0C: "PED_TYPE_GANG9",
    0x0D: "PED_TYPE_GANG10",
    0x0E: "PED_TYPE_GANG11",
    0x0F: "PED_TYPE_GANG12",
    0x15: "PED_TYPE_FIRMAN",
    0x17: "PED_TYPE_CRIMINAL",
    0x19: "PED_TYPE_GANG",
    0x1A: "PED_TYPE_SPECIAL",
    0x1C: "PED_TYPE_GUNDEALER"
};

// ==========================================
// PED COMPONENTS
// ==========================================

const pedComponentHex = {
    0x00: "PED_COMPONENT_HEAD",
    0x01: "PED_COMPONENT_UPPER",
    0x02: "PED_COMPONENT_LOWER",
    0x03: "PED_COMPONENT_SUSE",
    0x04: "PED_COMPONENT_HAND",
    0x05: "PED_COMPONENT_FEET",
    0x06: "PED_COMPONENT_JACKET",
    0x07: "PED_COMPONENT_HAIR",
    0x08: "PED_COMPONENT_SUS2",
    0x09: "PED_COMPONENT_TEEF",
    0x0A: "PED_COMPONENT_FACE"
};

// ==========================================
// PED RACES
// ==========================================

const pedRaceHex = {
    0x01: "PED_RACE_UNIVERSAL",
    0x02: "PED_RACE_WHITE",
    0x03: "PED_RACE_BLACK",
    0x04: "PED_RACE_CHINESE",
    0x05: "PED_RACE_LATINO",
    0x06: "PED_RACE_ARABIC",
    0x07: "PED_RACE_BAL",
    0x08: "PED_RACE_JAMAICAN",
    0x09: "PED_RACE_KOREAN",
    0x0A: "PED_RACE_ITALIAN",
    0x0B: "PED_RACE_PAKISTANI"
};

// ==========================================
// PED LOOKUP API
// ==========================================

Test.API.getPedType = function getPedType(pedID) {
    return pedTypeHex[pedID] || "Unknown (" + pedID + ")";
};

Test.API.getPedComponent = function getPedComponent(pedID) {
    return pedComponentHex[pedID] || "Unknown (" + pedID + ")";
};

Test.API.getPedRace = function getPedRace(pedID) {
    return pedRaceHex[pedID] || "Unknown (" + pedID + ")";
};
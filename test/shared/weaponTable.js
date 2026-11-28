"use strict";

var Test = Test || {};
Test.API = Test.API || {};

const Episodes = gta.ivEpisodes;

const weaponSlotHex = {
	0x00: "WEAPON_SLOT_UNARMED",
	0x01: "WEAPON_SLOT_MELEE",
	0x02: "WEAPON_SLOT_HANDGUN",
	0x03: "WEAPON_SLOT_SHOTGUN",
	0x04: "WEAPON_SLOT_SMG",
	0x05: "WEAPON_SLOT_RIFLE",
	0x06: "WEAPON_SLOT_SNIPER",
	0x08: "WEAPON_SLOT_THROWN",
	0x09: "WEAPON_SLOT_SPECIAL",
	0x0A: "WEAPON_SLOT_GIFT",
	0x0B: "WEAPON_SLOT_PARACHUTE"
};

const weaponNameID = {
	// --- Base Game (Shared across all episodes) ---
	0x00: { all: "Unarmed" },
	0x01: { all: "Baseball Bat" },
	0x02: { all: "Pool Cue" },
	0x03: { all: "Knife" },
	0x04: { all: "Grenade" },
	0x05: { all: "Molotov" },
	0x06: { all: "Rocket" },
	0x07: { all: "Pistol" },
	0x09: { all: "Combat Pistol" },
	0x0A: { all: "Pump Shotgun" },
	0x0B: { all: "Combat Shotgun" },
	0x0C: { all: "Micro SMG" },
	0x0D: { all: "SMG" },
	0x0E: { all: "Assault Rifle" },
	0x0F: { all: "Carbine Rifle" },
	0x10: { all: "Combat Sniper" },
	0x11: { all: "Sniper Rifle" },
	0x12: { all: "RPG" },
	0x13: { all: "Flamethrower" },
	0x14: { all: "Minigun" },

	// --- Episodic Weapons (1 = TLAD, 2 = TBoGT) ---
	0x15: { 1: "Grenade Launcher", 2: "Grenade Launcher" },
	0x16: { 1: "Assault Shotgun" },
	0x18: { 1: "Broken Pool Cue" },
	0x19: { 1: "Grenade Launcher Shell", 2: "Grenade Launcher Shell" },
	0x1A: { 1: "Sawn-Off Shotgun" },
	0x1B: { 1: "Automatic 9mm" },
	0x1C: { 1: "Pipe Bomb" },
	0x1D: { 2: "Pistol .44" },
	0x1E: { 2: "Explosive Shotgun" },
	0x1F: { 2: "Automatic Shotgun" },
	0x20: { 2: "Assault SMG" },
	0x21: { 2: "Gold SMG" },
	0x22: { 2: "Advanced MG" },
	0x23: { 2: "Advanced Sniper" },
	0x24: { 2: "Sticky Bomb" },
	0x25: { 2: "Buzzard Rocket Launcher" },
	0x26: { 2: "Buzzard Rockets" },
	0x27: { 2: "Buzzard Miniguns" },
	0x28: { 2: "APC Cannons" },
	0x29: { 2: "Parachute" },

	// --- Misc ---
	0x2D: { all: "Camera" },
	0x2E: { all: "Thrown Object" }
};


Test.API.getWeaponName = function getWeaponName(id, episode) {
	var entry = weaponNameID[id];
	if (!entry) {
		return "Unknown (" + id + ")";
	}

	if (entry[episode] !== undefined) {
		return entry[episode];
	}

	if (entry.all !== undefined) {
		return entry.all;
	}

	return "Invalid weapon for Episode " + episode;
};
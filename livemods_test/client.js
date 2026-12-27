"use strict";

// Add-on cars. The folder "lapd" is the mod; its content.dat lists what to load.
// Commands: /lm_spawn [model] (server-owned)  /lm_local [model]  /lm_siren  /lm_clear
const MOD = "lapd";
let loaded = false;
let spawned = [];

function log(text)
{
	message("[livemods] " + text);
	console.log("[livemods] " + text);
}

// Created on this client with the game's own natives; "true" shares it with other players
function spawnCar(model)
{
	let step = "start";
	try
	{
		step = "hash";
		let hash = natives.getHashKey(model);

		step = "requestModel";
		natives.requestModel(hash);

		step = "loadAllObjectsNow";
		natives.loadAllObjectsNow();

		step = "position";
		let position = localPlayer.position;

		step = "createCar";
		let car = natives.createCar(hash, new Vec3(position.x + 4.0, position.y, position.z + 1.0), true);
		if (!car)
		{
			log("createCar returned nothing for " + model);
			return;
		}

		spawned.push(car);
		log("spawned " + model);
	}
	catch (error)
	{
		log("spawn failed at " + step + ": " + error);
	}
}

function clearCars()
{
	while (spawned.length > 0)
	{
		try
		{
			destroyElement(spawned.pop());
		}
		catch (error)
		{
			log("could not remove a car: " + error);
		}
	}
}

// Uses the game's own siren switch on the car you are in (or the last one spawned)
function toggleSiren()
{
	try
	{
		let car = localPlayer.vehicle || spawned[spawned.length - 1];
		if (!car)
		{
			log("no car to use");
			return;
		}

		let turnOn = !natives.isCarSirenOn(car);
		natives.switchCarSiren(car, turnOn);
		log("asked for siren " + (turnOn ? "on" : "off") + ", game says: " + (natives.isCarSirenOn(car) ? "on" : "off"));
	}
	catch (error)
	{
		log("siren failed: " + error);
	}
}

addCommandHandler("lm_siren", () => {
	toggleSiren();
});

addEventHandler("OnResourceReady", (event, resource) => {
	if (resource !== thisResource)
		return;

	loaded = gta.liveMods.load(MOD);
	log("load(" + MOD + ") -> " + loaded);
});

addCommandHandler("lm_spawn", (command, params) => {
	let model = params.trim() || "police5";
	log("asking the server for " + model);
	triggerNetworkEvent("lm:spawn", model);
});

// For comparison: the car is created by this client only, which worked before
addCommandHandler("lm_local", (command, params) => {
	spawnCar(params.trim() || "police5");
});

addCommandHandler("lm_clear", () => {
	clearCars();
	triggerNetworkEvent("lm:clear");
});

addEventHandler("OnResourceStop", (event, resource) => {
	if (resource !== thisResource)
		return;

	clearCars();
	if (loaded)
		gta.liveMods.unload(MOD);
});

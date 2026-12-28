"use strict";

// The server creates every car and remembers who asked for it.
const ALLOWED = ["police5", "police6", "lapd3", "lapd4", "admiral"];
const MAX_PER_PLAYER = 3;
let cars = []; // { vehicle, ownerIndex, ownerName, model }

// GTA's model name hash, worked out here so the server never trusts a number from a client
function hashModel(name)
{
	let hash = 0;
	for (let i = 0; i < name.length; i++)
	{
		hash = (hash + name.toLowerCase().charCodeAt(i)) >>> 0;
		hash = (hash + (hash << 10)) >>> 0;
		hash = (hash ^ (hash >>> 6)) >>> 0;
	}
	hash = (hash + (hash << 3)) >>> 0;
	hash = (hash ^ (hash >>> 11)) >>> 0;
	return (hash + (hash << 15)) >>> 0;
}

function removeCar(entry)
{
	try
	{
		destroyElement(entry.vehicle);
	}
	catch (error)
	{
		console.log("[livemods] could not remove " + entry.model + ": " + error);
	}
}

function removeCarsOf(client)
{
	cars.filter(entry => entry.ownerIndex === client.index).forEach(removeCar);
	cars = cars.filter(entry => entry.ownerIndex !== client.index);
}

addNetworkHandler("lm:spawn", (client, model) => {
	let player = client.player;
	if (!player || !ALLOWED.includes(model))
		return;

	let owned = cars.filter(entry => entry.ownerIndex === client.index);
	if (owned.length >= MAX_PER_PLAYER)
	{
		removeCar(owned[0]);
		cars.splice(cars.indexOf(owned[0]), 1);
	}

	let position = player.position;
	let vehicle = gta.createVehicle(hashModel(model), new Vec3(position.x + 4.0, position.y, position.z + 1.0));
	if (!vehicle)
	{
		console.log("[livemods] server could not create " + model);
		return;
	}

	cars.push({ vehicle: vehicle, ownerIndex: client.index, ownerName: client.name, model: model });
	console.log("[livemods] " + client.name + " owns a new " + model + " (" + cars.length + " cars in total)");
});

addNetworkHandler("lm:clear", (client) => {
	removeCarsOf(client);
});

addEventHandler("OnPlayerQuit", (event, client, reason) => {
	removeCarsOf(client);
});

function CheckModule(){
	var moduleVersion = module.entitycore.version();
	var apiVersion =module.entitycore.api_version();
	var hasLoaded = module.entitycore.ready();
	if (hasLoaded){
	console.log("[Server] Entity Core version " + moduleVersion + " loaded successfully." + " Checking API version... " + apiVersion);
	}
	else{
		console.log("[Server] Module Did Not Load");
	}
}

CheckModule();

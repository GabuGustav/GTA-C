"use strict";

let spawned = [];

addNetworkHandler("lm:spawn", (client, modelHash) => {
	let player = client.player;
	if (!player)
		return;

	let position = player.position;
	let vehicle = gta.createVehicle(modelHash, new Vec3(position.x + 4.0, position.y, position.z + 1.0));
	if (vehicle)
		spawned.push(vehicle);
});

addNetworkHandler("lm:clear", (client) => {
	while (spawned.length > 0)
		destroyElement(spawned.pop());
});
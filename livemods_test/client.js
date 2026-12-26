"use strict";

// Replaces existing models. Assets load by themselves as soon as the download finishes.
// Commands: /lm_spawn [model]  /lm_clear
const ASSET_FOLDER = "assets";
let assetsLoaded = false;

function log(text)
{
	message("[livemods] " + text);
	console.log("[livemods] " + text);
}

// Optional: a failure here must never stop the assets from loading
function setTraffic(density)
{
	try
	{
		gta.trafficDensity = density;
		log("traffic density set to " + density);
	}
	catch (error)
	{
		log("could not change traffic: " + error);
	}
}

addEventHandler("OnResourceReady", (event, resource) => {
	if (resource !== thisResource)
		return;

	// Try to stop new traffic (police included) from grabbing the model first
	setTraffic(0.0);

	assetsLoaded = gta.liveMods.loadAssets(ASSET_FOLDER);
	log("loadAssets -> " + assetsLoaded + ". Wait for 0 waiting before spawning");
});

addCommandHandler("lm_spawn", (command, params) => {
	let model = params.trim() || "police";
	triggerNetworkEvent("lm:spawn", natives.getHashKey(model));
	log("spawn request " + model);
});

addCommandHandler("lm_clear", () => {
	triggerNetworkEvent("lm:clear");
	log("removed spawned cars");
});

addEventHandler("OnResourceStop", (event, resource) => {
	if (resource !== thisResource)
		return;

	if (assetsLoaded)
		gta.liveMods.unloadAssets(ASSET_FOLDER);
	setTraffic(1.0);
});
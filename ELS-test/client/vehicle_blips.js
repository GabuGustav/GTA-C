"use strict";

// A local-only blip for the vehicle spawned for this client.
// The server continues to own the vehicle; this client creates only its map marker.

const OWN_VEHICLE_BLIP_ICON = 68; // GTA IV BLIP_COP_CAR
const OWN_VEHICLE_BLIP_SIZE = 2;
const OWN_VEHICLE_BLIP_COLOUR = 0;

let ownVehicleBlips = {}; // { [vehicleId]: Blip }

function removeOwnVehicleBlip(vehicleId) {
    const key = String(vehicleId);
    const blip = ownVehicleBlips[key];
    if (!blip) return;

    delete ownVehicleBlips[key];
    try {
        destroyElement(blip);
    } catch (error) {
        console.log("[Vehicle Blip] Could not destroy blip for vehicle " + key + ": " + error);
    }
}

function attachOwnVehicleBlip(vehicleId, attempt) {
    const key = String(vehicleId);
    if (ownVehicleBlips[key]) return;

    const vehicle = getElementFromId(Number(vehicleId));
    if (!vehicle || !vehicle.isType(ELEMENT_VEHICLE)) {
        if (attempt < 20) {
            setTimeout(function() {
                attachOwnVehicleBlip(vehicleId, attempt + 1);
            }, 250);
        } else {
            console.log("[Vehicle Blip] Vehicle " + key +
                " did not become available on the client; no blip created.");
        }
        return;
    }

    try {
        const blip = gta.createBlipAttachedTo(
            vehicle,
            OWN_VEHICLE_BLIP_ICON,
            OWN_VEHICLE_BLIP_SIZE,
            OWN_VEHICLE_BLIP_COLOUR,
            true,
            false
        );

        if (!blip) {
            console.log("[Vehicle Blip] gta.createBlipAttachedTo returned no blip for " + key);
            return;
        }

        ownVehicleBlips[key] = blip;
        console.log("[Vehicle Blip] Tracking spawned vehicle | vehicle=" + key +
            " | blip=" + blip.id);
    } catch (error) {
        console.log("[Vehicle Blip] Failed to create blip for vehicle " + key + ": " + error);
    }
}

addNetworkHandler("els:vehicleSpawned", function(vehicleId, modelName) {
    console.log("[Vehicle Blip] Spawn notification | vehicle=" + vehicleId +
        " | model=" + modelName);
    attachOwnVehicleBlip(vehicleId, 0);
});

addEventHandler("OnElementDestroy", function(event, element) {
    if (!element || !element.isType(ELEMENT_VEHICLE)) return;
    removeOwnVehicleBlip(element.id);
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;
    Object.keys(ownVehicleBlips).forEach(removeOwnVehicleBlip);
});

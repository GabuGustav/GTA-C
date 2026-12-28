"use strict";

// The server targets els:vehicleSpawned only to the owner. Create a local GTA IV
// native blip so no networked Blip element needs to be replicated.
let ownedVehicleBlip = null;
let pendingVehicleBlipRequest = 0;

function removeOwnedVehicleBlip() {
    if (ownedVehicleBlip !== null) {
        try {
            natives.removeBlip(ownedVehicleBlip);
        } catch (error) {
            console.log("[ELS Vehicle Blip] Could not remove local blip: " + error);
        }
    }
    ownedVehicleBlip = null;
}

addNetworkHandler("els:vehicleSpawned", function(vehicleId, modelName) {
    pendingVehicleBlipRequest++;
    const requestId = pendingVehicleBlipRequest;
    removeOwnedVehicleBlip();

    console.log("[ELS Vehicle Blip] Waiting for owner vehicle | vehicle=" +
        vehicleId + " | model=" + modelName);

    let attempts = 0;
    function createWhenStreamed() {
        if (requestId !== pendingVehicleBlipRequest) return;
        attempts++;

        const vehicle = getElementFromId(vehicleId);
        if (vehicle && vehicle.id !== -1 && vehicle.isType(ELEMENT_VEHICLE)) {
            try {
                if (typeof natives.doesVehicleExist === "function" &&
                    natives.doesVehicleExist(vehicle) !== true) {
                    throw new Error("vehicle native handle is not streamed yet");
                }

                const blip = natives.addBlipForCar(vehicle);
                if (typeof blip === "number") {
                    ownedVehicleBlip = blip;
                    console.log("[ELS Vehicle Blip] Created local owner blip | vehicle=" +
                        vehicleId + " | blip=" + blip);
                    return;
                }
                throw new Error("natives.addBlipForCar returned a non-numeric handle");
            } catch (error) {
                if (attempts >= 30) {
                    console.log("[ELS Vehicle Blip] Native creation failed | vehicle=" +
                        vehicleId + " | error=" + error);
                    return;
                }
            }
        }

        if (attempts < 30) {
            setTimeout(createWhenStreamed, 100);
        } else {
            console.log("[ELS Vehicle Blip] Vehicle did not stream in; no local blip created | vehicle=" +
                vehicleId);
        }
    }
    createWhenStreamed();
});

addEventHandler("OnResourceStop", function(event, resource) {
    if (resource !== thisResource) return;
    pendingVehicleBlipRequest++;
    removeOwnedVehicleBlip();
});

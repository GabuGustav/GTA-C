"use strict";
//Detect if player's gun is aiming at NPC/Polic ad if there are peds around who report
console.log ("[Weapon System] Weapon detection loading");
//Create Namespac(I think!)
var Test = Test || {};
Test.API = Test.API || {};

var playerIndex = natives.getPlayerId();
//Create 2 variables to store if the player is aiming at an NPC or a police officer(NOT SURE IF IT WILL WORK BUT I WILL TRY)
var isAimingAtPed = false;
var isAimingAtCop = false;

//Detect weapon client is using
// Detect weapon client is using
function detectWeapon() {
	var playerWeapon = myPed.weapon;
	var episode = gta.ivEpisode;

	// Check that playerWeapon exists and episode is 0, 1, or 2
	if (playerWeapon != null && [0, 1, 2].indexOf(episode) !== -1) {
		console.log("PlayerWeapon is: " + typeof(playerWeapon) + " | ID: " + playerWeapon + " | Episode: " + episode);
		
		// Pass playerWeapon and episode into outputName
		outputName(playerWeapon, episode);
	} else {
		console.log("Weapon or episode invalid -> Weapon: " + playerWeapon + ", Episode: " + episode);
	}

	return { id: playerWeapon, episode: episode };
}

// Output player name + weapon using
function outputName(id, episode) {
    var weaponName = Test.API.getWeaponName(id, episode);

    if (id == 0) {
        message(clientName + " is unarmed.", COLOUR_AQUA);
        if (weaponLabel) {
            weaponLabel.innerRML = "Unarmed";
        }
    } else {
        message(clientName + " is using a " + weaponName + " in the episode " + episode, COLOUR_AQUA);
        if (weaponLabel) {
            weaponLabel.innerRML = String(weaponName);
        }
    }
}

// Track previous weapon OUTSIDE OnProcess(OnProcess is an inbuilt function that runs every frame) so it persists across frames
//create a variable to store the previous weapon ID
var previousWeapon = null;

addEventHandler("OnProcess", function (event, deltaTime) {
	// Wait until the local player ped is spawned
	if (myPed == null) {
		return;
	}
	//variable to store the current weapon ID
	var currentWeapon = myPed.weapon;

	// Only trigger when the weapon ID changes from the previous frame
	if (currentWeapon != null && currentWeapon !== previousWeapon) {
		previousWeapon = currentWeapon;
		detectWeapon();
	} // Call the checkAiming function to detect if the player is aiming at an NPC or a police officer
});


//I created a timer varable so that the console log will only run once after 10 seconds of loading the script, and then it will be cleared so it doesn't run again.
var loadedTimer = null;

loadedTimer = setTimeout( function(){
console.log ("[Weapon System] Loaded...")
}, 10000);

if (loadedTimer != null){
    clearTimeout(loadedTimer);
}

/*Since we can detect the weapon the player is using, we can also detect if the player is aiming at an NPC or a police officer.
We can do this by checking if the player's crosshair is over an NPC or a police officer.
If it is, we can then check if there are any peds around who can report the player for aiming at them.
If there are, we can then trigger a report to the server. BUT THATS EASIER SAID THAN DONE*/


//CREATE A FUNCTION TO CHECK IF THE PLAYER IS AIMING AT AN NPC OR A POLICE OFFICER, but now that we have reated it, 
// it has no way to be called so we have to spit it into twoso that one can call he other but be careful to not have 
// an infinite loop of calling each other, so we will call the checkAiming function in the OnProcess event handler,
//  and then we will call the checkIfAimingAtCop function in the checkAiming function, 
// but we will only call it if the player is aiming at an NPC or a police officer, 
// and we will also check if there are any peds around who can report the player for aiming at them, and if there are,
//  we will trigger a report to the server{WIP}

function checkAiming() {
    var playerPos = myPed.position;
    var peds = getPeds();

    var isAimingAtPed = false;
    var closestDistance = 25;
    var targetedPed = null;

    if (!peds || peds.length === 0) {
        return {
            isAimingAtPed: false,
            ped: null,
            distance: null
        };
    }

    for (var i = 0; i < peds.length; i++) {
        var ped = peds[i];

        if (!ped || ped === myPed) continue;

        try {
            if (ped.health <= 0) continue;
            if (!natives.doesCharExist(ped)) continue;

            var pedPos = ped.position;
            var distance = playerPos.distance(pedPos);

            if (distance > closestDistance) continue;

            var targeted =
                natives.isPlayerTargettingChar(playerIndex, ped);

            var freeAiming =
                natives.isPlayerFreeAimingAtChar(playerIndex, ped);

            if (targeted || freeAiming) {
                isAimingAtPed = true;
                closestDistance = distance;
                targetedPed = ped;
            }

        } catch (e) {
            console.error("Error checking ped " + i + ": " + e);
        }
    }

    return {
        isAimingAtPed: isAimingAtPed,
        ped: targetedPed,
        distance: targetedPed ? closestDistance : null
    };
}



function checkIfAimingAtCop(result) {
    if (!result.isAimingAtPed || !result.ped) return;

    var ped = result.ped;

    var pedTypeID = natives.getPedType(ped);
    var pedType = Test.API.getPedType(pedTypeID);

    console.log("Ped type ID: " + pedTypeID);
    console.log("Ped type: " + pedType);
	

    if (pedTypeID === 3) {
        console.log("Player is aiming at a police officer.");
    }
}


function inspectPed(ped) {
    console.log("========== PED INSPECTION ==========");

    var pedType = natives.getPedType(ped);
    var isMale = natives.isCharMale(ped);
    var charModel = natives.getCharModel(ped);
    var modelFromIndex = natives.getPedModelFromIndex(ped.modelIndex);

    console.log("Entity ID: " + ped.id);
    console.log("Model Index: " + ped.modelIndex);
    console.log("Character Model: " + charModel);
    console.log("Model From Index: " + modelFromIndex);

    console.log("Ped Type: " + pedType);
    console.log("Ped Type Name: " + Test.API.getPedType(pedType));

    console.log("Is Male: " + isMale);
    console.log("Is Female: " + !isMale);

    console.log("====================================");
}




var aimingCheckTimer = null;

aimingCheckTimer = setInterval(function () {

    var result = checkAiming();

    if (result.isAimingAtPed) {
        console.log("Player is aiming at a ped.");
        console.log("Distance: " + result.distance);

        checkIfAimingAtCop(result);
		inspectPed(result.ped);

    } else {
        console.log("Player is not aiming at any ped.");
    }

}, 1000);
let hudDoc = null;
let weaponLabel = null;

addEventHandler("OnResourceStart", (event, resource) => {
    if (resource === thisResource) {
        hudDoc = rml.loadDocument("client/rml-test/hud.rml");

        if (hudDoc) {
            weaponLabel = hudDoc.getElementById("weapon-label");
            hudDoc.show();
        }
    }
});

// Example function to update the HUD text dynamically
function updateWeaponHud(weaponName) {
    if (weaponLabel) {
        weaponLabel.innerRML = weaponName;
    }
}

"use strict";

var atmDoc = null;
var amountInput = null;

function openAtm() {
    if (atmDoc) return;

    atmDoc = rml.loadDocument("client/rml-test/atm.rml");
    if (!atmDoc) return;

    amountInput = atmDoc.getElementById("amount-input");

    atmDoc.getElementById("btn-withdraw").addEventListener("click", function () {
        var amount = parseInt(amountInput.value, 10);
        if (!isNaN(amount) && amount > 0) {
            console.log("Withdraw requested: $" + amount);
            // triggerNetworkEvent("atm:withdraw", amount);
            amountInput.value = "";
        }
    });

    atmDoc.getElementById("btn-deposit").addEventListener("click", function () {
        var amount = parseInt(amountInput.value, 10);
        if (!isNaN(amount) && amount > 0) {
            console.log("Deposit requested: $" + amount);
            // triggerNetworkEvent("atm:deposit", amount);
            amountInput.value = "";
        }
    });

    atmDoc.getElementById("btn-close").addEventListener("click", closeAtm);

    atmDoc.show();
    gui.showCursor(true, true);
}

function closeAtm() {
    if (atmDoc) {
        atmDoc.close();
        atmDoc = null;
        amountInput = null;
    }
    gui.showCursor(false, true);
}

// Example: Press F5 to toggle the ATM window
bindKey(SDLK_F5, KEYSTATE_DOWN, function () {
    if (atmDoc) {
        closeAtm();
    } else {
        openAtm();
    }
});

addEventHandler("OnResourceStop", function (event, resource) {
    if (resource === thisResource) {
        closeAtm();
    }
});


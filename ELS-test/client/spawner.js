"use strict";

var spawnerDoc = null;
var selectedIndex = 0;
var fontLoaded = false;

function updateSelection(newIndex) {
    if (!spawnerDoc || POLICE_CATALOG.length === 0) return;

    if (newIndex < 0) newIndex = POLICE_CATALOG.length - 1;
    if (newIndex >= POLICE_CATALOG.length) newIndex = 0;

    var prevEl = spawnerDoc.getElementById("car-item-" + selectedIndex);
    if (prevEl) {
        prevEl.setAttribute("class", "car-item");
    }

    selectedIndex = newIndex;

    var currEl = spawnerDoc.getElementById("car-item-" + selectedIndex);
    if (currEl) {
        currEl.setAttribute("class", "car-item selected");
        if (typeof currEl.scrollIntoView === "function") {
            currEl.scrollIntoView(false);
        }
    }
}

function spawnSelectedVehicle() {
    var entry = POLICE_CATALOG[selectedIndex];
    if (!entry) return;

    var pos = localPlayer ? localPlayer.position : null;
    var heading = localPlayer ? localPlayer.heading : 0;
    var hash = getModelHash(entry.model);

    console.log("[Spawner] Pre-streaming & requesting spawn for: " + entry.model);
    closeSpawner();

    if (!entry.addon && natives.isModelInCdimage(hash) && !natives.hasModelLoaded(hash)) {
        natives.requestModel(hash);
        var tries = 0;
        var waitStream = setInterval(function () {
            tries++;
            if (natives.hasModelLoaded(hash) || tries >= 25) {
                clearInterval(waitStream);
                triggerNetworkEvent("els:spawnVehicle", entry.model, pos, heading);
            }
        }, 100);
    } else {
        triggerNetworkEvent("els:spawnVehicle", entry.model, pos, heading);
    }
}


function openSpawner() {
    if (spawnerDoc) return;

    if (!fontLoaded && typeof rml.loadFontFace === "function") {
        rml.loadFontFace("shared/Roboto_SemiCondensed-Regular.ttf");
        fontLoaded = true;
    }

    spawnerDoc = rml.loadDocument("ui/spawner.rml");
    if (!spawnerDoc) {
        console.log("[Spawner] ERROR: Failed to load ui/spawner.rml");
        return;
    }

    var listContainer = spawnerDoc.getElementById("vehicle-list");
    if (listContainer) {
        var html = "";
        for (var i = 0; i < POLICE_CATALOG.length; i++) {
            var entry = POLICE_CATALOG[i];
            var cls = (i === selectedIndex) ? "car-item selected" : "car-item";
            html += '<div id="car-item-' + i + '" class="' + cls + '">'
                  + '<span class="car-cat">[' + entry.category + ']</span>'
                  + '<span class="car-name">' + entry.label + '</span>'
                  + '</div>';
        }
        listContainer.innerRML = html;

        for (var j = 0; j < POLICE_CATALOG.length; j++) {
            (function (idx) {
                var item = spawnerDoc.getElementById("car-item-" + idx);
                if (item) {
                    item.addEventListener("mouseover", function () {
                        updateSelection(idx);
                    });
                    item.addEventListener("mousedown", function () {
                        selectedIndex = idx;
                        spawnSelectedVehicle();
                    });
                }
            })(j);
        }
    }

    spawnerDoc.show();
    gui.showCursor(true, true);
    updateSelection(selectedIndex);
}

function closeSpawner() {
    if (spawnerDoc) {
        spawnerDoc.close();
        spawnerDoc = null;
    }
    gui.showCursor(false, true);
}

bindKey(SDLK_F3, KEYSTATE_DOWN, function () {
    if (spawnerDoc) {
        closeSpawner();
    } else {
        openSpawner();
    }
});

bindKey(SDLK_UP, KEYSTATE_DOWN, function () {
    if (spawnerDoc) updateSelection(selectedIndex - 1);
});

bindKey(SDLK_DOWN, KEYSTATE_DOWN, function () {
    if (spawnerDoc) updateSelection(selectedIndex + 1);
});

bindKey(SDLK_RETURN, KEYSTATE_DOWN, function () {
    if (spawnerDoc) spawnSelectedVehicle();
});

bindKey(SDLK_ESCAPE, KEYSTATE_DOWN, function () {
    if (spawnerDoc) closeSpawner();
});

addEventHandler("OnResourceStop", function (event, resource) {
    if (resource === thisResource) {
        closeSpawner();
    }
});

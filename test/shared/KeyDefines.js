"use strict";

var Test = Test || {};
Test.API = Test.API || {};

const controllerButtonID = {
	DPAD_UP: 8,
	DPAD_DOWN: 9,
	DPAD_LEFT: 10,
	DPAD_RIGHT: 11,
	START: 12,
	BACK: 13,
	X: 14,
	Y: 15,
	A: 16,
	B: 17,
	LB: 4,
	LT: 5,
	RB: 6,
	RT: 7,
	L3: 18,
	R3: 19
};

const controllerButtonName = {
	4:  { xbox: "LB",      ps: "L1" },
	5:  { xbox: "LT",      ps: "L2" },
	6:  { xbox: "RB",      ps: "R1" },
	7:  { xbox: "RT",      ps: "R2" },
	8:  { xbox: "D-Up",    ps: "D-Up" },
	9:  { xbox: "D-Down",  ps: "D-Down" },
	10: { xbox: "D-Left",  ps: "D-Left" },
	11: { xbox: "D-Right", ps: "D-Right" },
	12: { xbox: "Start",   ps: "Options" },
	13: { xbox: "Back",    ps: "Share" },
	14: { xbox: "X",       ps: "Square" },
	15: { xbox: "Y",       ps: "Triangle" },
	16: { xbox: "A",       ps: "Cross" },
	17: { xbox: "B",       ps: "Circle" },
	18: { xbox: "L3",      ps: "L3" },
	19: { xbox: "R3",      ps: "R3" }
};

Test.API.ButtonID = controllerButtonID;
Test.API.ButtonName = controllerButtonName;
Test.API._padPrevState = Test.API._padPrevState || {};

Test.API.getButtonName = function getButtonName(id, layout) {
	var entry = controllerButtonName[id];
	if (!entry) {
		return "Unknown (" + id + ")";
	}

	var style = layout || "xbox";
	if (entry[style] !== undefined) {
		return entry[style];
	}

	return entry.xbox;
};

Test.API.isButtonDown = function isButtonDown(buttonId, padIndex) {
	if (typeof natives === "undefined") return false;
	var pad = padIndex || 0;
	return Boolean(natives.isButtonPressed(pad, buttonId));
};


Test.API.wasButtonJustPressed = function wasButtonJustPressed(buttonId, padIndex) {
	var pad = padIndex || 0;
	var key = pad + "_" + buttonId;
	var isDown = Test.API.isButtonDown(buttonId, pad);
	var wasDown = Boolean(Test.API._padPrevState[key]);

	Test.API._padPrevState[key] = isDown;
	return isDown && !wasDown;
};

Test.API.wasComboPressed = function wasComboPressed(modifierId, triggerId, padIndex) {
	var triggerJustPressed = Test.API.wasButtonJustPressed(triggerId, padIndex);
	return Test.API.isButtonDown(modifierId, padIndex) && triggerJustPressed;
};

Test.API.getPressedButtons = function getPressedButtons(justPressed, padIndex) {
	var pressed = [];
	var keys = Object.keys(controllerButtonID);

	for (var i = 0; i < keys.length; i++) {
		var name = keys[i];
		var id = controllerButtonID[name];
		var active = justPressed
			? Test.API.wasButtonJustPressed(id, padIndex)
			: Test.API.isButtonDown(id, padIndex);

		if (active) {
			pressed.push(id);
		}
	}

	return pressed;
};

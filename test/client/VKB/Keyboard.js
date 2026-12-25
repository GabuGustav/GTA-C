"use strict";

var Test = Test || {};
Test.VirtualKeyboard = Test.VirtualKeyboard || {};

const keyboardLayouts = {
	lower: [
		["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="],
		["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "[", "]"],
		["a", "s", "d", "f", "g", "h", "j", "k", "l", ";", "'", "/"],
		["SHIFT", "z", "x", "c", "v", "b", "n", "m", ",", ".", "?", "BACK"],
		["/", "SPACE", "CLEAR", "SEND"]
	],
	upper: [
		["!", "@", "#", "$", "%", "^", "&", "*", "(", ")", "_", "+"],
		["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "{", "}"],
		["A", "S", "D", "F", "G", "H", "J", "K", "L", ":", "\"", "\\"],
		["SHIFT", "Z", "X", "C", "V", "B", "N", "M", "<", ">", "~", "BACK"],
		["/", "SPACE", "CLEAR", "SEND"]
	]
};

Test.VirtualKeyboard.state = {
	doc: null,
	isOpen: false,
	isShift: false,
	row: 0,
	col: 0,
	buffer: "",
	padLayout: "xbox" // Switch to "ps" for Cross/Circle/Square/Triangle prompts
};

Test.VirtualKeyboard.init = function init() {
    var doc = rml.loadDocument("client/VKB/keyboard.rml");

    if (!doc) {
        console.error("[VirtualKeyboard] Failed to load client/VKB/keyboard.rml");
        return;
    }

    doc.hide();
    Test.VirtualKeyboard.state.doc = doc;

    Test.VirtualKeyboard.updateHints();
    Test.VirtualKeyboard.renderGrid();

    console.log("[VirtualKeyboard] Document loaded successfully.");
};


// Dynamically build header button hints using Test.API.getButtonName
Test.VirtualKeyboard.updateHints = function updateHints() {
	var st = Test.VirtualKeyboard.state;
	if (!st.doc) return;

	var hintsEl = st.doc.getElementById("vkb-hints");
	if (!hintsEl) return;

	var btn = Test.API.ButtonID;
	var style = st.padLayout;

	hintsEl.innerRML =
		"[" + Test.API.getButtonName(btn.A, style) + "] Select  " +
		"[" + Test.API.getButtonName(btn.X, style) + "] Backspace  " +
		"[" + Test.API.getButtonName(btn.Y, style) + "] Space  " +
		"[" + Test.API.getButtonName(btn.LB, style) + "] Shift  " +
		"[" + Test.API.getButtonName(btn.START, style) + "] Send  " +
		"[" + Test.API.getButtonName(btn.B, style) + "] Close";
};

function escapeRml(str) {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/\{/g, "&#123;")
		.replace(/\}/g, "&#125;");
}

Test.VirtualKeyboard.renderGrid = function renderGrid() {
	var st = Test.VirtualKeyboard.state;
	if (!st.doc) return;

	var layout = st.isShift ? keyboardLayouts.upper : keyboardLayouts.lower;
	var gridEl = st.doc.getElementById("vkb-grid");
	var modeEl = st.doc.getElementById("vkb-mode");

	if (modeEl) {
		modeEl.innerRML = st.isShift ? "UPPERCASE / SYMBOLS" : "LOWERCASE";
	}

	var html = "";
	for (var r = 0; r < layout.length; r++) {
		html += '<div class="vkb-row">';
		for (var c = 0; c < layout[r].length; c++) {
			var label = layout[r][c];
			var classes = "vkb-key";

			if (label === "SPACE") classes += " special space";
			else if (label === "SEND") classes += " special send";
			else if (label.length > 1) classes += " special";

			if (r === st.row && c === st.col) {
				classes += " active";
			}

			html += '<div class="' + classes + '">' + escapeRml(label) + "</div>";
		}
		html += "</div>";
	}

	gridEl.innerRML = html;
	Test.VirtualKeyboard.updateTextDisplay();
};

Test.VirtualKeyboard.updateTextDisplay = function updateTextDisplay() {
	var st = Test.VirtualKeyboard.state;
	if (!st.doc) return;

	var textEl = st.doc.getElementById("vkb-text");
	if (textEl) {
		textEl.innerRML = escapeRml(st.buffer);
	}
};


Test.VirtualKeyboard.open = function open() {
	var st = Test.VirtualKeyboard.state;
	if (!st.doc || st.isOpen) return;

	st.isOpen = true;
	st.row = 0;
	st.col = 0;
	st.doc.show();
	Test.VirtualKeyboard.renderGrid();

    natives.setPlayerControl(natives.getPlayerId(), false);
};

Test.VirtualKeyboard.close = function close() {
	var st = Test.VirtualKeyboard.state;
	if (!st.doc || !st.isOpen) return;

	st.isOpen = false;
	st.doc.hide();

    natives.setPlayerControl(natives.getPlayerId(), true);
};

Test.VirtualKeyboard.move = function move(dRow, dCol) {
	var st = Test.VirtualKeyboard.state;
	var layout = st.isShift ? keyboardLayouts.upper : keyboardLayouts.lower;

	st.row = (st.row + dRow + layout.length) % layout.length;
	var rowLen = layout[st.row].length;

	if (dCol !== 0) {
		st.col = (st.col + dCol + rowLen) % rowLen;
	} else if (st.col >= rowLen) {
		st.col = rowLen - 1;
	}

	Test.VirtualKeyboard.renderGrid();
};

Test.VirtualKeyboard.activateSelectedKey = function activateSelectedKey() {
	var st = Test.VirtualKeyboard.state;
	var layout = st.isShift ? keyboardLayouts.upper : keyboardLayouts.lower;
	var key = layout[st.row][st.col];

	if (key === "SHIFT") {
		st.isShift = !st.isShift;
		Test.VirtualKeyboard.renderGrid();
	} else if (key === "BACK") {
		st.buffer = st.buffer.slice(0, -1);
		Test.VirtualKeyboard.updateTextDisplay();
	} else if (key === "CLEAR") {
		st.buffer = "";
		Test.VirtualKeyboard.updateTextDisplay();
	} else if (key === "SPACE") {
		st.buffer += " ";
		Test.VirtualKeyboard.updateTextDisplay();
	} else if (key === "SEND") {
		Test.VirtualKeyboard.submit();
	} else {
		st.buffer += key;
		Test.VirtualKeyboard.updateTextDisplay();
	}
};

Test.VirtualKeyboard.submit = function submit() {
	var st = Test.VirtualKeyboard.state;
	var text = st.buffer.trim();

	st.buffer = "";
	Test.VirtualKeyboard.close();

	if (text.length === 0) return;

	triggerNetworkEvent("vkb:sendChat", text);
};


addEventHandler("OnResourceStart", function(event, resource) {
	if (resource === thisResource) {
		Test.VirtualKeyboard.init();
	}
});

addEventHandler("OnProcess", function(event, deltaTime) {
	var st = Test.VirtualKeyboard.state;
	var btn = Test.API.ButtonID;

	// Toggle virtual keyboard with LB + B
	if (Test.API.wasComboPressed(btn.LB, btn.B)) {
		if (st.isOpen) {
			Test.VirtualKeyboard.close();
		} else {
			Test.VirtualKeyboard.open();
		}
		return;
	}

	if (!st.isOpen) return;

	// D-Pad grid navigation
	if (Test.API.wasButtonJustPressed(btn.DPAD_UP))    Test.VirtualKeyboard.move(-1, 0);
	if (Test.API.wasButtonJustPressed(btn.DPAD_DOWN))  Test.VirtualKeyboard.move(1, 0);
	if (Test.API.wasButtonJustPressed(btn.DPAD_LEFT))  Test.VirtualKeyboard.move(0, -1);
	if (Test.API.wasButtonJustPressed(btn.DPAD_RIGHT)) Test.VirtualKeyboard.move(0, 1);

	// Action shortcuts
	if (Test.API.wasButtonJustPressed(btn.A)) {
		Test.VirtualKeyboard.activateSelectedKey();
	}
	if (Test.API.wasButtonJustPressed(btn.X)) {
		st.buffer = st.buffer.slice(0, -1);
		Test.VirtualKeyboard.updateTextDisplay();
	}
	if (Test.API.wasButtonJustPressed(btn.Y)) {
		st.buffer += " ";
		Test.VirtualKeyboard.updateTextDisplay();
	}
	if (Test.API.wasButtonJustPressed(btn.LB)) {
		st.isShift = !st.isShift;
		Test.VirtualKeyboard.renderGrid();
	}
	if (Test.API.wasButtonJustPressed(btn.START)) {
		Test.VirtualKeyboard.submit();
	}
	if (Test.API.wasButtonJustPressed(btn.B)) {
		Test.VirtualKeyboard.close();
	}
});

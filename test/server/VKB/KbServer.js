addNetworkHandler("vkb:sendChat", function(client, text) {
	if (!client || typeof text !== "string") return;

	var cleanText = text.trim();
	if (cleanText.length === 0) return;

	if (cleanText.charAt(0) === "/") {
		var withoutSlash = cleanText.slice(1).trim();
		if (withoutSlash.length === 0) return;

		var spaceIdx = withoutSlash.indexOf(" ");
		var cmd = spaceIdx === -1 ? withoutSlash : withoutSlash.slice(0, spaceIdx);
		var params = spaceIdx === -1 ? "" : withoutSlash.slice(spaceIdx + 1).trim();

		// Fire standard server command handlers across all resources
		triggerEvent("OnPlayerCommand", null, cmd.toLowerCase(), params, client);
	} else {
		// Broadcast normal chat message to all players
		message(client.name + ": " + cleanText);
	}
});

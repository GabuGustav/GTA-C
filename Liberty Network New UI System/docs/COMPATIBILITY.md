# Compatibility and verification ledger

This file distinguishes official documentation from behavior verified in a live GTA Connected runtime.

## Runtime verification status

No live client test has been performed as part of this initial repository change. Therefore, the items below must not be labelled runtime-verified yet.

| Feature | Evidence | Status | Notes |
|---|---|---|---|
| `rml.loadDocument` exists on client | Official Client Functions index | Documented | Exact path behavior still needs runtime confirmation |
| `RmlDocument.show()` | Official Client Functions index | Documented | Used by the example |
| `RmlDocument.hide()` | Official Client Functions index | Documented | Not yet used |
| `RmlDocument.close()` | Official Client Functions index | Documented | Used for cleanup |
| `RmlElement.getElementById()` | Official Client Functions index | Documented | Interaction lesson will use it |
| `RmlElement.addEventListener()` | Dedicated wiki page | Documented | Event callback receives RmlEvent |
| RML file declaration using `<file type="client">` | Official Resources guide | Documented | This resource declares its RML/RCSS files |
| RCSS linked through `<link type="text/rcss">` | Existing repository RML test | Experimental | Confirm in-game |
| Resource-relative RML path including `ui/` | Existing repository RML test uses resource-relative paths | Experimental | Confirm exact path resolution |
| RCSS `dp` units | Existing repository RML test | Experimental | Confirm rendering and scaling |
| RCSS percentage dimensions | Existing repository RML test | Experimental | Confirm rendering |
| Font family registration and external TTF loading | Existing repository discussion/test setup | Unknown | Keep out of the first display milestone |

## Verification checklist

When a developer tests this resource in GTA Connected:

- [ ] Resource starts without a script error.
- [ ] The display RML document loads.
- [ ] The linked RCSS file is applied.
- [ ] The panel is visible at common resolutions/aspect ratios.
- [ ] All three sample cards render.
- [ ] Stopping the resource closes the document.
- [ ] Restarting the resource loads exactly one document (no duplicate panels).
- [ ] No missing-file or missing-font warnings occur.

Record the GTA Connected client build, game, resolution, exact console output and result before changing an item to **Verified**.

## Sources

- Client API index: https://wiki.gtaconnected.com/Client/Functions
- Resource and meta.xml guide: https://wiki.gtaconnected.com/Resources
- RML event listener: https://wiki.gtaconnected.com/RmlElement.addEventListener
- Existing repository experiment: `test/client/rml-test/`

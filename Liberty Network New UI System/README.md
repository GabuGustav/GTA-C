# Liberty Network New UI System

A standalone, beginner-oriented RML/RCSS resource for GTA Connected. It is intended to become both a reusable UI foundation and a practical guide to client-side UI scripting.

## Current status

**Version:** 0.1.0  
**Current phase:** Phase 1 — displaying content  
**Runtime verification:** Pending in a live GTA Connected client

This initial implementation is deliberately limited to displaying, hiding and closing an RML document. It does not yet implement clickable controls, text input, cursor management or network events.

## Install

1. Copy the `Liberty Network New UI System` folder into the GTA Connected server's `resources` directory.
2. Add this entry inside the `<resources>` section of `server.xml`:

   ```xml
   <resource src="Liberty Network New UI System" />
   ```

3. Start or refresh the resource.
4. Join with a GTA Connected client and run `/lnui`.

Commands:

| Command | Purpose |
| --- | --- |
| `/lnui` | Load (if needed) and show the display example |
| `/lnuihide` | Hide the current document without closing it |
| `/lnuiclose` | Close the current document and release the stored reference |

## Resource layout

```text
Liberty Network New UI System/
├── meta.xml
├── README.md
├── Client/
│   └── Main.js
├── UI/
│   └── Examples/
│       ├── 01-display.rml
│       └── 01-display.rcss
└── docs/
    ├── README.md
    ├── API-REFERENCE.md
    └── 01-DISPLAY.md
```

## Learning path

1. Display and layout: RML documents, RCSS, text, panels, dimensions and assets.
2. Interaction: RML elements, events, controls, focus and input.
3. GTA Connected events: client events and lifecycle management.
4. Networking: safely connecting client UI actions to server-side handlers.
5. Reusable interfaces: authentication, admin, ATM, inventory and other examples.

## Documentation rules

Every investigated behavior must be marked as one of:

- **Documented** — explicitly described by the GTA Connected wiki.
- **Observed** — confirmed in a live client/resource test.
- **Experimental** — implemented but not yet verified in-game.
- **Unsupported** — confirmed unavailable or not working in the tested build.
- **Unknown** — not investigated yet.

Do not treat generic RmlUi documentation as proof that a feature is supported by GTA Connected. The GTA Connected wiki and live runtime behavior take priority.

See [the documentation index](docs/README.md) and the [Liberty Network migration plan](docs/LIBERTY-NETWORK-MIGRATION.md).

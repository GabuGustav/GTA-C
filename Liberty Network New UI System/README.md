# Liberty Network New UI System

A standalone RML/RCSS resource for GTA Connected. Its purpose is twofold:

1. Provide a reusable UI foundation for Liberty Network and other GTA Connected resources.
2. Teach developers who are new to GTA Connected scripting through small, verifiable examples.

This resource is intentionally separate from the existing `LIberty Network` roleplay resource. It does not replace authentication or admin UI yet.

## Current status

- **Version:** 0.1.0
- **Phase:** 1 — Display fundamentals
- **Runtime verification:** Pending in a live GTA Connected client
- **Network integration:** Not implemented
- **Interactive controls:** Not implemented

## Resource layout

```text
Liberty Network New UI System/
├── meta.xml
├── README.md
├── client/
│   └── Init.js
├── docs/
│   ├── README.md
│   ├── API-REFERENCE.md
│   ├── COMPATIBILITY.md
│   └── lessons/
│       └── 01-display-fundamentals.md
└── ui/
    └── examples/
        ├── display.rml
        └── display.rcss
```

## Installation

Add the resource to the server's `server.xml` resource list:

```xml
<resource src="Liberty Network New UI System" />
```

Start or restart the resource using the normal GTA Connected resource controls.

## First lesson: display

The first example loads `ui/examples/display.rml` when this resource starts. The RML document links to `display.rcss`, which styles the document.

The client bootstrap uses the documented `rml.loadDocument` function and the returned document's `show()` and `close()` methods.

## Learning sequence

1. Display and drawing with RML/RCSS.
2. Layout, typography, colors, images and reusable visual components.
3. User interaction: buttons, input fields, focus and cursor behavior.
4. Client-side event handling.
5. Client/server event integration and safe data exchange.
6. Replacing Liberty Network's authentication and admin UI incrementally.

## Documentation policy

Every API or behavior discovered during development is recorded in `docs/`. Features are labelled:

- **Verified:** tested in a live GTA Connected client.
- **Documented:** present in the official wiki, but not yet tested in this resource.
- **Experimental:** implemented but not yet confirmed in the target runtime.
- **Unsupported:** confirmed not to work in the target runtime.
- **Unknown:** not investigated.

Do not treat generic RmlUi documentation as proof that a feature is supported by GTA Connected. The GTA Connected wiki and observed runtime behavior take priority.

## Existing Liberty Network migration

The existing Liberty Network authentication, admin, spawn and server systems remain untouched. The new UI resource will first establish a reliable RML foundation. Individual old interfaces can then be migrated and connected to their existing server event contracts in controlled steps.

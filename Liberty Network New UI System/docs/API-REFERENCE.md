# GTA Connected RML/RCSS API Reference

This is a GTA Connected-specific reference. It records the engine API exposed by the wiki and separates documented behavior from behavior still awaiting a live test.

## Status definitions

- **Documented** — present in the GTA Connected wiki.
- **Observed** — confirmed in a live GTA Connected client.
- **Experimental** — present in this resource but not yet runtime-verified.
- **Unknown** — the wiki/repository evidence reviewed so far does not settle the behavior.
- **Unsupported** — confirmed unavailable in the target runtime. No entries have this status yet.

## RML document API

| API | Wiki contract | Status |
| --- | --- | --- |
| `rml.loadDocument(filePath)` | Loads an RML file and returns an `RmlDocument`. | Documented |
| `RmlDocument.show()` | Shows the document. | Documented |
| `RmlDocument.hide()` | Hides the document. | Documented |
| `RmlDocument.close()` | Closes the document. RmlUi deletes it; using the object afterwards raises an error. | Documented |
| `RmlDocument.visible` | Document visibility property is listed. | Documented |
| `RmlDocument.title` | Document title property is listed. | Documented |

### Loading requirements and paths

The GTA Connected `rml.loadDocument` page explicitly states:

1. RML files must be declared in the resource's `meta.xml` using a `<file>` tag.
2. The file path passed to `rml.loadDocument` is relative to the resource root, not relative to the JavaScript file.
3. The example uses `rml.loadDocument("client/UI/styleTest.rml")` when that file is under the resource's `client/UI` directory.
4. Client files declared through `<file>` are cached on the player's system.

This resource therefore declares its RML and RCSS files as client files and loads the document using the resource-root path `UI/Examples/01-display.rml`.

Source: https://wiki.gtaconnected.com/rml.loadDocument

Lifecycle references:
- https://wiki.gtaconnected.com/RmlDocument.show
- https://wiki.gtaconnected.com/RmlDocument.hide
- https://wiki.gtaconnected.com/RmlDocument.close

Important: after calling `close()`, clear the stored JavaScript reference. GTA Connected documents that RmlUi deletes the document and using the closed object raises an error.

## RML element API

The GTA Connected client function index lists these RML element methods/properties:

- `getElementById`
- `querySelector`, `querySelectorAll`
- `addEventListener`, `removeEventListener`
- `innerRML`
- `value`
- `focus`, `blur`
- `disabled`
- `getAttribute`, `setAttribute`, `hasAttribute`, `removeAttribute`
- `getProperty`, `setProperty`, `removeProperty`
- `className`, `setClass`, `hasClass`
- `children`, `parentNode`, `ownerDocument), `tagName), `id), `click`

**Status:** Documented in the client function index. Individual method contracts and practical behavior must be reviewed before use.

Sources:
- https://wiki.gtaconnected.com/Client/Functions
- https://wiki.gtaconnected.com/RmlElement.getElementById
- https://wiki.gtaconnected.com/RmlElement.addEventListener

## RML events

The GTA Connected wiki documents `RmlElement.addEventListener(type, handler, capture)`. The handler receives an `RmlEvent`. The event types named by the wiki include `click`, `change`, `keydown` and `submit`.

The event object API index lists `type`, `target`, `currentTarget`, `getParameter`, `stopPropagation` and `stopImmediatePropagation`.

**Status:** Documented; practical examples belong to the interaction phase.

Source: https://wiki.gtaconnected.com/RmlElement.addEventListener

## GTA Connected client events relevant to UI

| Event/API | Wiki evidence | Notes |
| --- | --- | --- |
| `OnResourceStart` | Client event page | Resource scripts have run; this does not guarantee client asset downloads have completed. |
| `OnResourceReady` | Client event page | All resource files have finished downloading to the client (script files are excluded). Use before loading client-side RML/assets. |
| `OnResourceStop` | Client event index | Used for cleanup. |
| `OnDrawnHUD` | Client event page | Called many times per second after the HUD is drawn; heavy work is discouraged. |
| `OnCharacter` | Client event index | Input event; exact callback signature still to be documented from its event page. |
| `OnKeyDown` | Client event index | Keyboard event; exact callback signature still to be documented from its event page. |
| `OnCursorDown` | Client event page | Receives the event and button, not cursor x/y coordinates. It repeats while held; use `OnCursorUp` for a single-click action. |
| `addEventHandler` | Function page | Adds an event handler; custom event names must first be registered with `addEvent`. |
| `bindEventHandler` | Function page | Adds a handler for a specific source item. |

Important correction for future tutorials: do not assume `OnCursorDown` passes cursor coordinates. The wiki signature is `onCursorDown(Event event, int button)`; cursor position is a separate GUI API.

Sources:
- https://wiki.gtaconnected.com/Client/Events/OnResourceReady
- https://wiki.gtaconnected.com/Client/Events/OnDrawnHUD
- https://wiki.gtaconnected.com/Client/Events/OnCursorDown
- https://wiki.gtaconnected.com/HowTo/Events
- https://wiki.gtaconnected.com/addEventHandler
- https://wiki.gtaconnected.com/bindEventHandler
- https://wiki.gtaconnected.com/addEvent

## RCSS, fonts and assets

The GTA Connected wiki pages reviewed so far establish that RML documents can be loaded and that client-side files must be declared in `meta.xml`. They do not yet settle the complete RCSS feature set, font registration behavior, supported units, selectors, layout properties or asset URL resolution.

These topics remain **Unknown / pending verification**. The initial example uses a small set of declarations also present in the existing GTA-C RML experiment, but that is not equivalent to a live test.

Do not add generic RmlUi features to this reference as GTA Connected support until the engine documentation or a live test confirms them.

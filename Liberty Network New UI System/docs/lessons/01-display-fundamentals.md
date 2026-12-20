# Lesson 01 — Display fundamentals

**Goal:** display a structured interface using RML and RCSS without drawing panels or text through GTA native rendering functions.

**Runtime status:** Implemented; live GTA Connected verification pending.

## 1. What RML and RCSS do

- **RML** describes the document structure: which elements exist and how they are nested.
- **RCSS** describes how those elements look: dimensions, spacing, colors, borders and text styling.
- **JavaScript** loads the document and controls its lifecycle.

The example is deliberately display-only. It does not register click handlers, show the cursor, or send network events.

## 2. Resource files

The resource declares both UI files in `meta.xml`:

```xml
<file src="ui/examples/display.rml" type="client" />
<file src="ui/examples/display.rcss" type="client" />
<script src="client/Init.js" type="client" language="javascript" />
```

The GTA Connected Resources guide says `src` paths are relative to the resource folder and that client files are declared with `<file>`.

## 3. RML structure

The example uses a document head, a stylesheet link and nested body elements:

```xml
<rml>
    <head>
        <title>Display example</title>
        <link type="text/rcss" href="display.rcss" />
    </head>
    <body>
        <div id="screen">
            <div id="panel">
                <h1>RML display fundamentals</h1>
                <p>Text inside a styled panel.</p>
            </div>
        </div>
    </body>
</rml>
```

The `id` attributes give elements stable names for later JavaScript lookup. This lesson does not need to look up elements because all visible content is static.

## 4. RCSS styling

The stylesheet applies dimensions, spacing, backgrounds, borders and text styling. The complete stylesheet is in `ui/examples/display.rcss`.

The use of `dp`, `rgba()`, inline-block layout and border shorthand in this first stylesheet is an **experimental compatibility sample** until it has been checked in a live GTA Connected client. The project must not present those details as verified merely because they are familiar from RmlUi/CSS.

## 5. Loading the document

The client bootstrap calls the documented client function `rml.loadDocument`:

```js
var document = rml.loadDocument("ui/examples/display.rml");

if (document) {
    document.show();
}
```

The document is closed when the resource stops:

```js
if (document) {
    document.close();
    document = null;
}
```

The resource's `Init.js` contains the complete lifecycle implementation and basic failure logging.

## 6. Expected result

A dark interface panel should appear with a heading, explanatory text and three visual cards. Each card uses a styled rectangle to demonstrate that an RML element can be used as a visual shape.

## 7. Troubleshooting

**Nothing appears**
- Check that the resource started.
- Check the client console for the `[LNUI]` log prefix.
- Confirm the RML and RCSS paths match the `meta.xml` declarations.
- Confirm the RML document loaded successfully.

**Document loads but styling is missing**
- Check the RCSS `<link>` path.
- Confirm the RCSS file is declared as a client file.
- Capture the client console output; do not guess at unsupported property names.

**Panel is clipped or positioned unexpectedly**
- Record the screen resolution and aspect ratio.
- Test one CSS property at a time.
- Update the compatibility ledger with the observed behavior.

## 8. What this lesson does not cover

- Buttons and text input.
- Cursor visibility or focus.
- RML event listeners.
- Client/server network events.
- Fonts or font registration.

Those topics are intentionally deferred to later lessons.

# Lesson 01 — Displaying an RML document

## Goal

Load an RML document from a GTA Connected resource, show it on screen, hide it, and close it.

This lesson intentionally avoids input controls and network events. Those are introduced after the rendering and document lifecycle are understood.

## 1. Declare the files

GTA Connected requires RML files to be declared in `meta.xml` as client files. RCSS is also a client asset referenced by the RML document, so this resource declares both:

```xml
<file src="UI/Examples/01-display.rml" type="client" />
<file src="UI/Examples/01-display.rcss" type="client" />
```

The file paths are relative to the resource root.

## 2. Create an RML document

RML describes the document structure. This example contains a screen wrapper, a panel, headings and paragraphs.

```xml
<rml>
    <head>
        <title>LNUI - Display Example</title>
        <link type="text/rcss" href="01-display.rcss" />
    </head>
    <body>
        <div id="screen">
            <div id="panel">
                <h1>RML UI SYSTEM</h1>
                <p>Content displayed by GTA Connected.</p>
            </div>
        </div>
    </body>
</rml>
```

The stylesheet link uses a path relative to the RML document in this example. That relative stylesheet resolution is still pending a live test in the target client.

## 3. Style the document

RCSS controls the visual presentation. The example styles the body, panel, text and accent rule. The exact set of supported RCSS properties and values is being recorded separately as they are verified.

## 4. Load and show the document

The documented GTA Connected function is:

```js
var document = rml.loadDocument("UI/Examples/01-display.rml");
document.show();
```

The path starts at the resource root. It is not relative to `Client/Main.js`.

Before loading client assets, wait for `OnResourceReady`. GTA Connected documents that this event fires when all resource files have finished downloading to the client. `OnResourceStart` can occur before those files are ready. This resource waits for `OnResourceReady` before calling `rml.loadDocument`.

## 5. Hide and close

```js
document.hide();  // Hide it while retaining the document.
document.show();  // Show it again.
document.close(); // Close the document when it is no longer needed.
document = null;  // Release this script's reference.
```

This resource exposes the lifecycle through commands:

- `/lnui` — load and show.
- `/lnuihide` — hide.
- `/lnuiclose` — close.

## 6. Try it in GTA Connected

1. Start the resource.
2. Run `/lnui`.
3. Confirm the styled panel appears.
4. Run `/lnuihide` and confirm it disappears.
5. Run `/lnui` again and confirm the same document can be shown again.
6. Run `/lnuiclose`, then `/lnui`, and confirm the document can be loaded again.

## Expected result and verification

**Implementation status:** Experimental — source code is committed, but it has not yet been tested in a live GTA Connected client.

Record the GTA Connected client version, any console errors, whether the stylesheet loaded, and whether each lifecycle command behaved as expected. Do not mark this lesson as runtime-verified until those checks pass.

## What comes next

The next lesson expands the visual foundation: layout, text hierarchy, colors, panels, dimensions, images and font handling. Interaction will follow after the display behavior is verified.

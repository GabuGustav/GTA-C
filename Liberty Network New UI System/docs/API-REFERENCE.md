# GTA Connected RML API reference

This page records the GTA Connected API surface relevant to this resource. It is not a replacement for the official wiki.

## Document loading

### `rml.loadDocument(path)`

- **Side:** Client
- **Purpose:** Loads an RML document.
- **Returns:** An RML document object, or a falsy result when loading fails (the failure behavior is observed in the repository's existing example; verify exact return semantics against the target client build).
- **Example used by this resource:**

```js
var document = rml.loadDocument("ui/examples/display.rml");

if (document) {
    document.show();
}
```

Official index: https://wiki.gtaconnected.com/Client/Functions

## RML document methods and properties

The official client function index lists:

| Member | Kind | Use |
|---|---|---|
| `show()` | Method | Show the document |
| `hide()` | Method | Hide the document |
| `close()` | Method | Close the document |
| `title` | Property | Document title |
| `visible` | Property | Document visibility |

The index lists these members but does not provide their full signatures or detailed semantics on the index page. Consult the individual wiki pages when available and test lifecycle edge cases before depending on them.

## RML element methods and properties

The official client function index lists:

- Lookup/traversal: `getElementById`, `querySelector`, `querySelectorAll`, `children`, `parentNode`.
- Content: `innerRML`, `value`.
- Attributes: `getAttribute`, `setAttribute`, `hasAttribute`, `removeAttribute`.
- Styling/classes: `getProperty`, `setProperty`, `removeProperty`, `className`, `hasClass`, `setClass`.
- Interaction methods: `addEventListener`, `removeEventListener`, `focus`, `blur`, `click`.
- Metadata: `id`, `tagName`, `disabled`, `ownerDocument`.

Do not assume browser DOM behavior beyond what the GTA Connected documentation and runtime tests establish.

## RML event listener

The wiki documents:

```js
element.addEventListener(string type, function handler, [bool capture = false])
```

The callback receives an `RmlEvent`. The wiki lists event types such as `click`, `change`, `keydown` and `submit`.

Important documented behavior: a listener belongs to the resource that registered it. It is removed when that resource stops and is not called while the resource is stopped.

Source: https://wiki.gtaconnected.com/RmlElement.addEventListener

## Resource lifecycle used here

The resource bootstrap follows the repository's existing RML experiment:

```js
addEventHandler("OnResourceStart", function (event, resource) {
    if (resource === thisResource) {
        // Load and show this resource's document.
    }
});

addEventHandler("OnResourceStop", function (event, resource) {
    if (resource === thisResource) {
        // Close this resource's document.
    }
});
```

This lifecycle pattern is present in `test/client/rml-test/client.js` in this repository. It is documented here as an existing project pattern; verify it against the exact server/client build used for deployment.

## Related official references

- Client functions: https://wiki.gtaconnected.com/Client/Functions
- RML event listener: https://wiki.gtaconnected.com/RmlElement.addEventListener
- GTA Connected resources and `meta.xml`: https://wiki.gtaconnected.com/Resources

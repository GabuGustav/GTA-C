# Liberty Network UI Migration Plan

## Objective

Use the existing Liberty Network RP resource as the real integration target for the new RML/RCSS UI, while keeping the new UI system independently documented and reusable.

The migration must preserve server-side authentication, authorization, spawn lifecycle, moderation and network contracts. The rendering layer is what changes; server business logic must not be rewritten merely to accommodate the UI.

## Existing implementation inspected

Repository source reviewed at base commit `e2e181499dce8d2db261977ec8e2c98b47f4a4db`.

### Authentication UI

Current file: `LIberty Network/Core/Client/Auth/UI.js`

Responsibilities currently combined in this file:

- Authentication panel state (login/register, fields, status).
- Manual rectangle and text rendering.
- Cursor and keyboard handling.
- Text entry and password masking.
- Calls to existing authentication network events.
- Receives authentication result/state/error events.

Existing client-to-server contract:

| Event | Arguments |
| --- | --- |
| `ln:login` | username, password |
| `ln:register` | username, password, email |

Existing server-to-client contract:

| Event | Arguments |
| --- | --- |
| `ln:authState` | authenticated flag, account ID, JSON state |
| `ln:authResult` | action, success flag, account ID, refresh token, JSON result |
| `ln:authError` | code, message, lock remaining |

Source files:
- `LIberty Network/Core/Client/Auth/UI.js`
- `LIberty Network/Core/Client/Auth/Init.js`
- `LIberty Network/Core/Server/Auth/Network.js`

### Admin UI

Current files:

- `LIberty Network/Core/Client/Admin/Panel.js`
- `LIberty Network/Core/Client/Admin/Panel2.js`
- `LIberty Network/Core/Client/Admin/Panel3.js`

The three scripts implement panel state and rendering, selection/actions, keyboard/cursor handling and network response handlers.

Existing client-to-server contract:

| Event | Arguments |
| --- | --- |
| `ln:adminList` | none |
| `ln:adminAction` | action, target, JSON arguments |

Existing server-to-client contract:

| Event | Arguments |
| --- | --- |
| `ln:adminState` | staff flag, permission level |
| `ln:adminRoster` | JSON player roster |
| `ln:adminResult` | action, success flag, JSON result |
| `ln:adminError` | code, message |
| `ln:adminAnnounce` | announcement text |

Source files:
- `LIberty Network/Core/Client/Admin/Panel.js`
- `LIberty Network/Core/Client/Admin/Panel2.js`
- `LIberty Network/Core/Client/Admin/Panel3.js`
- `LIberty Network/Core/Server/Admin/Network.js`

## Migration rules

1. Preserve server-side authentication, account, session, security, moderation and spawn code.
2. Preserve existing network event names and positional argument contracts unless a separately reviewed server change is necessary.
3. Replace UI rendering with RML/RCSS documents.
4. Move UI state and event binding into clearly separated client modules.
5. Never trust client-side visibility or permission state as authorization. The server must continue to validate every protected admin action.
6. Do not delete the old UI implementation until its RML replacement has passed in-game tests for the same flows.
7. Keep this UI resource useful without Liberty Network: examples and common helpers must not depend on LN authentication/admin internals.

## Phased migration

| Phase | Work | Status |
| --- | --- | --- |
| 0 | Inspect Liberty Network UI and server event contracts | Documented from source |
| 1 | Standalone RML resource, display example and document lifecycle | Implemented; live test pending |
| 2 | Verify RCSS syntax, layout, text, fonts and asset loading in GTA Connected | Pending |
| 3 | Build reusable RML document/controller helpers | Pending |
| 4 | Port authentication panel while preserving `ln:login`, `ln:register` and response events | Pending |
| 5 | Port admin panel while preserving admin network contracts and server permission checks | Pending |
| 6 | Remove superseded native-rendering UI code only after parity tests | Pending |
| 7 | Publish beginner tutorials and complete compatibility ledger | Pending |

## Test matrix for authentication parity

- Login screen appears when the existing auth flow requires it.
- Register mode and optional email field work.
- Username/password input and password masking work.
- Login sends the exact existing positional arguments.
- Register sends the exact existing positional arguments.
- Server errors are shown to the player.
- Successful authentication closes or transitions away from the panel.
- Server-side auth gating and spawn behavior remain unchanged.

## Test matrix for admin parity

- Non-staff clients cannot open or use protected actions.
- Staff state and roster render correctly.
- Player selection and all existing moderation actions remain available.
- Confirmation/reason flow works.
- Admin actions send the existing event and positional arguments.
- Server-side permission checks remain authoritative.
- Errors and action results are displayed.

## Current boundary

The new resource does not yet import or copy Liberty Network's server-side RP implementation. It is currently a standalone RML foundation. The migration above describes how it will be connected to the real Liberty Network UI without prematurely duplicating or changing its security-sensitive server code.

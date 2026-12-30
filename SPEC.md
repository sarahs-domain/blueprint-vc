# Blueprint — Product Specification

**Project:** Interactive 2D interior space planner  
**Authors:** Sarah Abu Salah, Rahaf Tannous  
**Course:** Vibe Coding — Information Systems  
**Scope:** MVP (minimum viable product)

## 1. Product overview

Blueprint is a responsive web application for planning rectangular interior spaces using real-world dimensions. Users can place, move, rotate and resize furniture on an interactive 2D floor plan, identify unsuitable placements, compare alternative layouts and request AI-generated recommendations for better space utilization.

### Problem and target users

It is difficult to estimate whether furniture will fit a room and how much floor space will remain available. Many professional planning tools require prior design experience. Blueprint targets people planning living spaces, home offices and offices without professional interior-design knowledge.

### Implementation guidance

This document defines the required behavior, not a prescribed technology stack. Requirements marked **must** are mandatory. The technical conventions below clarify the original specification and are proposed defaults; record material changes in `DECISIONS.md`. Do not expand the MVP without approval. Prioritize a working editor, accurate geometry, persistence, authorization and responsive usability before optional polish.

## 2. Roles and authorization

| Capability | Regular user | Administrator |
| --- | --- | --- |
| Register and sign in | Yes | Yes |
| Create, read, edit, duplicate and delete own projects | Yes | Not part of the admin workflow |
| Browse active furniture catalog | Yes | Yes |
| Request layout analysis and AI recommendations for own projects | Yes | Not part of the admin workflow |
| Create, update and deactivate catalog items and manage categories | No | Yes |
| Access another user's private projects | No | No |
| Assign administrator privileges to oneself | No | No |

- Public registration must create regular-user accounts only.
- Administrator accounts must be provisioned through a trusted server-side process.
- Authentication, role checks and project ownership checks must be enforced on the server or database, not just through hidden UI controls.
- Every operation on a placed item must also verify ownership of its parent project.

## 3. User stories

| ID | Role | Story |
| --- | --- | --- |
| US-01 | User | I want to enter room dimensions so I can plan using actual measurements. |
| US-02 | User | I want to select furniture from a catalog so I can add it to the room. |
| US-03 | User | I want to move, rotate and resize furniture so I can explore alternative layouts. |
| US-04 | User | I want overlap and boundary alerts so I can avoid unsuitable layouts. |
| US-05 | User | I want to save and duplicate projects so I can compare alternatives. |
| US-06 | User | I want recommendations so I can make better use of available space. |
| US-07 | Administrator | I want to manage the catalog so users have an up-to-date range of furniture. |

## 4. Functional requirements

### FR-01 — Authentication

- Provide registration, login and logout.
- Validate required fields and email format; use secure authentication and credential handling.
- Redirect authenticated users to their appropriate workspace; protect private screens and endpoints.

### FR-02 — Project management

- Provide full CRUD for projects: create, list/read, update and delete.
- A project has a name and positive, finite room length and width.
- Display only projects belonging to the authenticated user.
- Allow duplication of a project, including its dimensions and all placed items, as an independent project.
- Require confirmation before deletion. Deleting a project must also remove its placed items.
- Saved projects must restore the exact saved room dimensions, furniture dimensions, coordinates and rotations when reopened.

### FR-03 — Interactive room editor

- Display a rectangular room in a top-down view, at a consistent scale, with a coordinate grid and visible room dimensions.
- Provide an active furniture catalog with category and item names and default dimensions.
- Allow adding, selecting, moving, resizing, rotating and removing placed furniture. Changes affect the placed instance, not the original catalog item.
- Support drag-based positioning on desktop and touch-friendly positioning or coordinate controls on mobile.
- Provide editable width, depth, position and rotation controls for the selected item.
- Rotation is restricted to 0°, 90°, 180° and 270°.
- Show overlap and out-of-bounds warnings as the layout changes. Visually distinguish affected items.
- Allow users to correct invalid placements without losing work. Proposed behavior: permit saving drafts with geometric warnings, but clearly mark them as invalid layouts; reject malformed data at the server.
- Provide a save action and a clear indication of save success or failure. Warn before leaving with unsaved changes.
- *(Added 2026-12-17, approved scope change.)* Allow marking **doors and windows** on the room's walls. Each opening sits on one wall (top, right, bottom or left), has a width and a distance from that wall's starting corner, and can be dragged along a wall or onto another wall. A door also has a hinge side and shows its swing. Prompt the user to add openings when a project has none, without forcing it.
- Furniture inside a door's swing area receives a **heads-up** warning. It is advisory: it does not make the layout invalid and does not affect the space metrics.

### FR-04 — Space analysis

- Show total room area, occupied floor area, free floor area and percentage occupied.
- Report furniture overlaps and items extending beyond room boundaries.
- Report furniture blocking a door's swing as a separate, advisory heads-up, and note when no door has been marked.
- Request AI recommendations explicitly through a user action, using the current layout.
- AI recommendations are advisory text; they must not automatically modify the layout or replace deterministic geometry checks.
- Allow returning to the editor to revise the layout.

### FR-05 — Catalog administration

- Administrators can list, create and edit furniture items, manage categories and remove items from the active catalog.
- Each item has a name, category, default dimensions and active/inactive status.
- *(Approved 2026-12-30)* Each item also has an optional **symbol**: the top-down drawing used for it in the catalog, editor and thumbnails. Administrators pick one from the built-in set or leave it on automatic, which matches a drawing from the item name. Items with no matching drawing show an outlined box with their initials. Symbols are a fixed list checked by the server; no uploaded or generated images.
- Proposed deletion policy: deactivate referenced catalog items rather than hard-delete them, preserving existing projects. Inactive items must not appear in the selection catalog for new placements.
- Validate all catalog inputs and enforce administrator authorization server-side.

## 5. Screens and navigation

Five meaningful screens are required. Registration and login may be separate views of one authentication screen.

| Screen | Main content and actions |
| --- | --- |
| Authentication | Blueprint branding, email/password form, sign-in and registration actions, validation messages. |
| My Projects | Project cards or list, new project action, open, duplicate and delete. Empty state for new accounts. |
| Room Editor | Furniture catalog, scaled room canvas, selected-item properties, save action, geometry warnings and analysis navigation. |
| Space Analysis | Total/occupied/free area metrics, occupancy chart, placement issues, AI recommendation panel and return-to-editor action. |
| Catalog Administration | Item table, category, dimensions, add/edit/deactivate actions and validation messages. Admin only. |

**User flow:** Register/sign in → My Projects → Create/open project → Room Editor → Space Analysis → Return to editor/save.

**Admin flow:** Sign in → Catalog Administration → Add/edit/deactivate items or manage categories.

### Original wireframes

The authors' five hand-drawn screen sketches are supplied in `docs/wireframes.png`. They are visual references, not pixel-perfect requirements. The screen definitions above remain sufficient to implement the application even if the image is unavailable.

![Original Blueprint wireframes](docs/wireframes.png)

## 6. Data model

Use persistent storage with referential integrity. Names below are logical entities; physical table names and ID types may vary with the chosen stack.

| Entity | Fields | Constraints |
| --- | --- | --- |
| Users | `id`, `name`, `email`, `role` | Unique email; role is user/admin; credentials managed securely by the authentication layer. |
| Projects | `id`, `user_id`, `name`, `room_length`, `room_width` | Owner required; nonempty name; positive finite dimensions. |
| Furniture | `id`, `name`, `category`, `default_length`, `default_width`, `status`, `symbol` | Nonempty name/category; positive finite dimensions; active/inactive status; `symbol` empty (automatic) or one of the built-in drawings. |
| PlacedItems | `id`, `project_id`, `furniture_id`, `x`, `y`, `length`, `width`, `rotation` | Valid project/catalog references; finite coordinates; positive finite dimensions; rotation in allowed set. |
| Openings *(added 2026-12-17)* | `id`, `project_id`, `kind`, `wall`, `offset`, `width`, `hinge` | Valid project reference; kind is door/window; wall is top/right/bottom/left; width 0.3–5 m and no longer than the wall; `offset ≥ 0` and `offset + width ≤ wall length`; hinge is start/end. At most 20 per project. |

Relationships:

- Users 1:N Projects.
- Projects 1:N PlacedItems.
- Projects 1:N Openings. Deleting or duplicating a project deletes or copies its openings with it.
- Furniture 1:N PlacedItems.
- Categories may be normalized into a separate table if needed for category management. Preserve valid category references.

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ PLACED_ITEMS : contains
    PROJECTS ||--o{ OPENINGS : has
    FURNITURE ||--o{ PLACED_ITEMS : references
```

## 7. Geometry and calculation rules

The following conventions resolve implementation ambiguities in the original specification. Use them consistently in the UI, server validation and tests.

- Store lengths and coordinates in meters; display measurements with units. Catalog dimensions may be displayed in centimeters if converted correctly.
- Room width is the horizontal X dimension; room length is the vertical Y dimension. Origin `(0, 0)` is the top-left corner, with positive X rightward and positive Y downward.
- A placed item's `width` is its unrotated horizontal size; `length` is its unrotated vertical size. Its coordinates represent the top-left corner of its rotated bounding rectangle. At 90° or 270°, effective width and length are swapped; at 0° or 180°, they remain unchanged.
- Treat furniture footprints as axis-aligned rectangles for MVP collision detection. Rotating an item updates its footprint. Keep its top-left anchor fixed unless the interface explicitly communicates a different positioning action.
- A footprint is out of bounds if its left/top edge is below zero or its right/bottom edge exceeds the corresponding room dimension. Touching a room boundary is valid.
- Two items overlap only when their footprints intersect with positive area. Edge or corner contact is not an overlap. Apply consistent floating-point tolerance.
- Total area = room width × room length.
- For valid layouts, occupied area = sum of furniture footprints; free area = total area − occupied area; occupancy percentage = occupied area / total area × 100.
- For layouts with overlaps or out-of-bounds items, flag the metrics as unavailable until corrected (rather than presenting double-counted or misleading results). Still show total area and all placement warnings.
- Canvas zoom or screen resizing must not change stored physical dimensions or positions.
- **Openings** *(added 2026-12-17)*: `offset` is measured along the wall from its starting corner: from the left end for the top and bottom walls, from the top end for the left and right walls. The hinge `start` is the end of the opening nearer that corner.
- **Door clearance:** a door's swing area is a square, `width × width`, on the room side of the door, spanning the door opening. Furniture whose footprint intersects that square with positive area is "in the way of the door". Touching its edge is fine. This check is advisory and never changes `isValid` or the metrics. Windows have no clearance area.
- When the room is resized, openings are kept on their wall: width is capped at the wall length and offset is clamped so the opening still fits.

## 8. External service: AI recommendations

Integrate an AI model through a server-side API to suggest improvements to furniture arrangement and space utilization.

- Input: room dimensions, furniture labels and footprints, coordinates, rotations, computed metrics (where valid) and detected issues. Do not send user names, email addresses or credentials.
- Output: concise, actionable layout suggestions based on supplied data; identify uncertainty when relevant. Treat output as untrusted text, not executable instructions.
- Enforce authentication and ownership before requesting recommendations. Keep the API key in server-side environment variables, never client code or the repository.
- Show loading, successful, empty and failure states. On timeout or API failure, display a useful error and allow retry; the editor and deterministic analysis must remain usable.
- Proposed implementation: bound input size and request frequency to control costs. Mock the external service in automated tests.
- Provider/model choice is open. No autonomous editing, architectural certification or claims of professional safety are required.

## 9. Acceptance criteria and automated tests

Implement at least five automated tests derived from these criteria, runnable with a single documented command. The criteria below define required behavior; testing more than the minimum is encouraged.

| ID | Action / input | Expected result |
| --- | --- | --- |
| AC-01 | Create a room 4 m wide and 5 m long | A correctly proportioned 2D room is displayed; total area is 20 m². |
| AC-02 | Submit a zero, negative or non-finite dimension | Input is rejected on client and server with a clear error. |
| AC-03 | Place two 1 × 1 m items at (0,0) and (0.5,0.5) | Both are flagged for overlap. |
| AC-04 | Place those items at (0,0) and (1,0) | No overlap warning; touching edges are allowed. |
| AC-05 | Place a 1 × 1 m item at (3.5,0) in a 4 m wide room | An out-of-bounds warning appears. |
| AC-06 | Rotate a 1.4 × 0.7 m footprint by 90° | Effective horizontal and vertical dimensions swap; warnings update. |
| AC-07 | Place non-overlapping 2 m² and 1 m² items inside a 20 m² room | Occupied area is 3 m²; free area is 17 m²; occupancy is 15%. |
| AC-08 | Save a project and reopen it | Room dimensions and all placed-item properties are restored. |
| AC-09 | Duplicate a project, then edit the copy | The copy initially matches the original; later edits do not change the original. |
| AC-10 | User A attempts direct access to User B's project or placed items | Server denies read/write/delete access, without exposing private data. |
| AC-11 | Regular user directly submits a catalog modification | Server denies the operation. |
| AC-12 | Admin edits/deactivates a catalog item | Change persists; inactive items are absent from new selections; existing layouts remain intact. |
| AC-13 | Authorized user requests recommendations | Recommendations display from the external service; deterministic metrics do not change. |
| AC-14 | External AI service fails | Clear retryable error; editing and geometric analysis still work. |
| AC-15 | Delete an owned project | Project and its placed items are removed; unrelated projects are unaffected. |
| AC-16 *(added 2026-12-17)* | In a 4 × 5 m room, place a 0.9 m door on the bottom wall at offset 1.5, then place a 1 × 1 m item at (1.5, 4.0) | The item gets a door heads-up; the layout stays valid and metrics are still shown. Moving the item to (1.5, 3.1), touching the swing edge, clears the heads-up. |

## 10. Non-functional requirements

- **Responsive UI:** Support desktop and mobile. The editor may collapse its side panels into drawers or stacked controls on smaller screens.
- **Usability:** Clear navigation, consistent units, readable text, visible selected states and understandable errors. Do not rely on color alone to communicate warnings.
- **Validation:** Validate all form inputs on client and server. Reject malformed payloads and unauthorized operations even when requests bypass the UI.
- **Security and privacy:** Enforce least privilege, protect credentials, avoid secrets in Git history, and use synthetic demo data rather than sensitive personal information. Document relevant security checks and fixes.
- **Reliability:** Preserve saved data across sessions; avoid partial project saves or duplicates. Handle network and service failures gracefully.
- **Deployment:** The web application must be deployed at a public URL and remain available through grading; private project data still requires authorization.

## 11. Visual design direction

- Interface language: English, left-to-right.
- Style: minimalist, inspired by architectural blueprints, with a coordinate grid, top-down furniture representations and clear toolbars.
- Font: Inter, with a sans-serif fallback. *(2026-12-17)* Exception: the "blueprint." wordmark in the logo uses Instrument Serif Italic, for the logo only.
- Theme *(2026-12-17)*: user pages use a soft low-hue gradient background with white cards; the admin area uses a dark navy "cyanotype" theme so it's clearly distinct; the editor canvas stays light.
- Palette (proposed exact values): navy `#20384E`, steel blue `#315A7A`, blue-gray `#A4BAC9`, light blue `#DCE7EE`, off-white `#F8FAFC`.
- Inspiration: [Floorplanner](https://floorplanner.com/) for the workspace/catalog; [RoomSketcher](https://www.roomsketcher.com/) for dimensional displays and top-down furniture.
- Prefer a coherent product-specific design over a generic dashboard template.

## 12. Out of scope

- 3D rendering or photorealistic visualization.
- Professional architectural, structural or engineering planning.
- Non-rectangular rooms or multi-room floor plans.
- Furniture purchasing or e-commerce.
- Real-time collaborative editing.
- Arbitrary-angle rotation (only 90-degree increments).
- Openings other than hinged doors and windows (sliding doors, radiators, outlets), and door swing directions other than into the room.

## 13. Initial division of work

- Student A: interface, room workspace and editing tools.
- Student B: database, authentication, authorization, catalog administration and external service integration.
- Shared: specification, testing, security, documentation and review of AI-generated code.
- Both students must understand the complete codebase. Individual assignment of these roles remains open.

## 14. Repository deliverables and development process

Maintain a private GitHub repository with these files at its root:

- `SPEC.md`: this living specification, updated when approved requirements change.
- `README.md`: purpose, target users, live URL, local setup, environment variable names, test command, architecture diagram, ERD, security review and division of work.
- `DECISIONS.md`: at least 10 dated, reasoned entries linked to commits, including at least three rejected or revised AI proposals and at least two security-related decisions.
- `AI-DISCLOSURE.md`: tools used and their purposes, AI-generated portions, human changes and decisions, verification, known limitations, external sources and joint responsibility declaration.

Use incremental commits and document significant decisions as they occur. Never commit real credentials. Provide demo accounts for both roles through the course submission channel, not the repository. Tag the final graded release `v1.0` and follow the course's deployment freeze rules.

### Suggested implementation order

1. Choose the stack, establish repository, schema and authentication; test authorization.
2. Implement project CRUD and catalog management with demo furniture.
3. Build the scaled room editor and deterministic geometry functions; add unit tests.
4. Connect editor persistence, duplication and analysis.
5. Integrate the AI service with failure handling.
6. Complete responsive design, integration tests, security review, documentation and deployment.

### Definition of done

All mandatory features and acceptance criteria are satisfied, at least five meaningful automated tests pass using one command, both roles can complete their primary workflows, the responsive application is deployed, and all required repository documentation is present. Known limitations are recorded honestly; optional features must not compromise the core workflow.

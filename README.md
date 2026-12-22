# House tour starting packet

A geometry-first React Three Fiber / Three.js prototype. **The included plan is a fictional demonstration, not the Dumont house.** The [supplied drawing](https://github.com/user-attachments/files/36728993/Dumont.HRV37.-.21-181.pdf) returned HTTP 404 when this packet was created. No dimensions have been extracted from it or verified against it. Obtain the drawing and complete the verification workflow below before using this model for design decisions.

## Run

Use Node.js 24 and npm:

```sh
npm install
npm run dev
```

Open the displayed local URL. `npm run build`, `npm run lint`, and `npm test` build, lint, and run the geometry checks. The production preview is available with `npm run preview` after building.

Switch between the 2D plan and 3D views in the sidebar. In dollhouse and overhead views, drag to orbit and scroll/pinch to zoom. In first person, use WASD or arrow keys and drag to look; on touch devices use the on-screen arrows and drag the model. Select a room to jump to its centre, and adjust eye height for standing or seated views. Select an active floor for navigation; floor checkboxes independently control visibility.

## Revise and verify a plan

1. Copy `public/plans/demo.json` to a new file in `public/plans/`, and add its filename to `public/plans/manifest.json`. Alternatively, import a JSON file in the application; imported revisions are kept in that browser's local storage. Export/keep the original JSON file yourself; browser storage is not a shared repository.
2. Give the revision a distinct `id` and `name`, record the drawing and revision in `source`, and document all estimated or missing measurements in `assumptions`. Replace the demo geometry; do not treat it as a trace of the supplied plan.
3. Enter each floor's measured geometry and inspect the dimensioned 2D view alongside the original drawing. Wall labels are **centre-line lengths**, room labels are rectangular floor-region dimensions, white wall gaps are doors, and blue gaps are windows. Compare dimensions, openings, orientation, and each floor with the original; record unresolved discrepancies. This packet has not completed that verification for the Dumont plan.
4. Inspect the 3D model and navigation only after the 2D geometry has been checked. Keep each revision as a separate JSON file; no application code changes are required. Stable fixture IDs preserve browser-local placeholder color choices across revisions. Imports with the same plan ID replace that browser's earlier revision; use different plan IDs to retain both.

### Geometry format

The demo file is the complete example. All measurements are **metres** in one shared coordinate system: X is horizontal across the plan, Z is horizontal down the plan, and Y is vertical. The origin and orientation should be recorded with the source. Floor `elevation` is the Y value of its finished floor relative to the common datum. Each floor has:

- `rooms`: rectangular floor/ceiling regions (`x`, `z`, `width`, `depth`) and room-jump targets.
- `walls`: centre-line `start` and `end` points `[x,z]`, `thickness`, `height`, and `openings`. Opening `offset` is measured along the wall from `start`; `width`, `sill`, and `height` define the opening. Openings must fit within the wall and not overlap. Doors are rendered as unobstructed gaps; windows are glass panels.
- `fixtures`: rectangular placeholders positioned by their minimum X/Z corner, with `width`, `depth`, `height`, hexadecimal `color`, and `kind` (`furniture` or `cabinet`). Optional `model` points to a local `/models/name.glb` file in `public/models/`; the model's own metre-scale origin is placed at the fixture X/Z and floor elevation. Placeholder dimensions and color do not scale or recolor glTF models.
- `ceilingHeight`, used for room ceiling slabs; walls have their own heights.

Every floor, room, wall, opening, and fixture ID must be unique within a revision. Retain the same fixture ID in subsequent revisions to retain its local color choice. The import validator checks structure, dimensions, and opening bounds, but **cannot verify architectural accuracy**.

## Prototype limitations

Rooms and slabs are rectangular, walls are straight, doors are open gaps, and fixtures are simple boxes unless a local GLB is supplied. There are no stairs, door animations, fixture collisions, or automatic PDF tracing. Wall collision is limited to the active floor and does not prevent walking outside through exterior doors. Room jumps use rectangle centres, so make sure those positions are clear of walls in edited plans. The 2D view is a checking aid, not a construction drawing; curved or irregular geometry must be approximated and documented until the format is extended.

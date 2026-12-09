# Local workflow inventory

This inventory supports HLS-101. It describes current capabilities, not an authenticated
service. Private content remains on the current device until deliberate export/transfer.

| Workflow | Site controls | Boundary |
| --- | --- | --- |
| Start/open project | Reset demo / Import JSON | Export first; project import replaces the current document |
| Preserve/restore | Export JSON / Import JSON; Back up saved browser data | Embedded photos/originals are private; reports, identities and history travel with backup |
| Import plan/reference | Import architectural SVG / Add original PDF or image | SVG replacement clears annotations; original reference alignment is visual |
| Photos/camera views | Add reference photos / Place and aim / numeric view controls | New photos are unplaced; physical position is supplied by the user |
| Architecture | Wall/window coordinate proposal / source editor | Explicit source review; schematic checks; preserve dimensions and locks |
| Open-path terminal junctions | Explicit path owner/subpart/start-or-end selection; Preview / Apply / Cancel | Open absolute-linear terminal slots across distinct owners only; whole-owner proof, no closed/internal vertices, snapping or physical conversion |
| Explicit shared endpoints | Choose native line members and A/B endpoints; target in drawing units; Preview / Apply / Cancel | Already coincident wall/window lines only; strict source/policy proof, no snapping/doors/path vertices; stylesheet and inline-style sources unsupported |
| Furniture/markups | Draw, select, precise Preview changes / Apply changes / Cancel changes | Furniture/boxes can scale and rotate about their center; overlay-only selections can translate as one reviewed group; furniture/box groups can scale or rotate around one common pivot; drawing units; no connected architectural transforms |
| Comments | Pin, review, record completion, reopen | Completion is attributed to a recorded change; adding a comment does not notify an agent |
| Layer management | Layer items, selection, hide/show, lock/unlock, reversible deletion | Locked/protected items cannot be adjusted; parent visibility still applies |
| Source-anchored spans | Measure source spans; explicit dimension/endpoints; preview/save/cancel/remove | Selected endpoints only; user threshold; unknown until source units/calibration are verified |
| Source dimension chains | Review dimension chains; ordered saved span bindings and separate overall total | Single horizontal/vertical chain; explicit existing tolerance; verified inputs required for pass/fail |
| Declared-ring metrics | Boundary review transient area/perimeter preview | Supported current integer schematic rings only; drawing units, no physical conversion or saved metric coverage |
| Consistency review | Review consistency, saved runs, rerun, choose an earlier comparison baseline, highlights | Stale runs cannot highlight; unknown/not-checked coverage is explicit |
| Selected overlay correction | Author selected overlay correction beside Revision instructions, then Preview adjustment / Apply or Cancel | One visible, unlocked furniture, box, arrow or paint overlay; explicit numeric values in drawing units |
| Portable agent work | Review corrections handoff / Review agent correction, including standalone line/path source requests | Deliberate private file/text transfer; version 1 contract; user reviews before Apply |
| Undo/history | Undo, Redo, View change history | Same-project review evidence retained; history capacity rejects further audit-producing edits atomically |
| Deliverable export | Export SVG / JSON / private consistency report | Exports include private content; they are not publication actions |
| Private asset records | Project assets; edit/link selected items; draft maintenance/issues; add reference metadata with preview/Save/Cancel; review/import/export private asset JSON | Stable identity and field provenance; read-only source metadata, no automatic source access |
| Vault source/attachments | Inert source references and saved local note/manual copies with inspection, download, backup and local-file comparison | No browser vault connector, retrieval or write-back; server authorization remains undeployed |
| Login/sharing/invites | Unavailable | No authenticated backend, remote private storage or email service deployed |

In **Review consistency**, choose a saved run and use **Compare with earlier saved run**.
The immediate predecessor is the default when eligible. The comparison labels both
runs and flags differences in source, checker or recorded coverage and missing legacy bindings. Runs
explicitly bound to another project are excluded. Finding counts describe differences in
saved evidence. Expand **Finding changes** beneath the counts to see added, removed
and changed IDs with their saved evidence. Changed findings show the baseline first,
followed by the selected run. A removed finding alone does not establish a correction.
The baseline choice is temporary and resets when the saved run changes or the dialog is reopened.

## Regression evidence

`npm test` uses fabricated plans for geometry, media metadata, review records, import
validation, asynchronous races, project identity, undo, locks and exact overlay operations.
Manual browser acceptance covers the connected controls and backup round trip. Tests do
not establish physical layout accuracy, structural safety, code compliance or actual
Codex/Claude service integration.

To author a correction in the editor, select one overlay and choose **Author selected
overlay correction**. The form names the overlay and shows its stable reference.
Enter the coordinates or dimensions to change. Blank fields keep their current values,
and zero is a valid entry. Revision instructions remain context for the handoff.
Preview opens the shared before/after review. Cancel discards approval. Apply saves
one undoable adjustment with a before/after audit entry and then runs consistency
review. The editor reports separately if the adjustment saved and the review failed
to save. Reopen the form if the project, source or selected overlay changes.

The fabricated production-handler tests cover a zero/decimal box preview, Cancel,
Apply, Undo/Redo, stale identity and selection, file-read supersession, storage
retry and post-commit report failure. Native focus and chooser behavior, XML
serialization and the clean-browser JSON/IndexedDB round trip remain in the
separate browser acceptance pass.

A selected furniture/box overlay also exposes one center-based uniform-scale canvas
handle. Dragging changes only the ghost; release prepares the shared proposal. Apply
commits one reversible revision, while Cancel, Escape or pointer cancellation discards
the gesture. Numeric controls remain available for exact input.

Group uniform scaling supports 2–100 selected furniture/box overlays. The preview shows
every affected item and one common pivot derived from the complete effective rotated
bounds. A percentage changes local sizes and distances from the pivot together. Review
the full selection before Apply; Cancel leaves all originals unchanged. Every member
must be supported, visible, unlocked and current. Arrows, paint, photos, comments and
architectural source are outside this operation.

Group rotation is a relative clockwise delta about the current effective selection
bounds center. Preview/apply/cancel uses the same all-member guards and one history
transaction. Inactive historical angle metadata blocks this operation until individual
reviewed activation; no silent field reinterpretation occurs. Every subsequent proposal
derives a fresh pivot. Use Undo for an exact reversal.

Opening endpoint associations support explicit source opening/two-wall endpoint selection,
three-segment preview, guarded Save/remove, Cancel and Undo. Source changes require explicit
reconfirmation; stale, missing or unsupported geometry remains unknown. Saved checker1.4
findings retain source evidence, and private JSON/manual handoffs retain records. This
workflow never alters source geometry or establishes door hosting, swing or clearance.

The group scaling handle reuses the same reviewed group-scale operation. Its displayed
grip uses effective rotated selection bounds; each drag derives from the original
selection snapshot. Release prepares the proposal, explicit Apply saves one revision,
and cancellation or any invalid member discards the gesture.

## Source-edit impact preview

Open source review or propose a numeric segment edit, then check the draft. The impact panel compares original/draft segments and lists affected explicit opening and measurement references. A changed source retains stale verification until each declaration is explicitly reviewed again. Renumbered or missing segment IDs remain unresolved. Edits to the draft invalidate the preview; check again before assessing impacts. Apply retains existing source-lock, dimension-label and transaction safeguards. This diagnostic preview does not preserve connections by moving neighbors automatically or establish room/hosted-door semantics.

Direct SVG edits, numeric segment proposals and editable version 1 correction imports
use the same Apply. Reopen the editor if the source or visibility/lock settings
change during review. Apply saves one undoable edit and attempts to save a consistency
review for that revision. If the edit saves and the review fails, open **Review
consistency** and select **Run current revision**. Undo and Redo retain saved reviews
and update which revision they describe.

Numeric source edits retain native line identities and attributes, keeping existing
endpoint declarations attached. Choose the segment again if its source or project
state changes. Stored declarations retain their original source hash and still need
explicit reconfirmation after Apply; this does not repair earlier orphaned references.

For a native polyline, numeric segment endpoints edit the corresponding vertices
without changing point count or segment IDs. Adjacent segments sharing those vertices
move too; inspect every changed segment in the impact preview before Apply. Separate
SVG shapes are not automatically joined. Attributes and all other vertices remain
intact; source-bound declarations still need explicit reconfirmation after editing.

An element ID that shadows a polyline segment reference is blocked before preview.
This deliberately conservative check can also block a native line with a colon-suffixed
ID beside a decorative polyline whose ID is that prefix. Review the source identities
explicitly; the editor does not choose an owner or rewrite references automatically.

For a native polygon, edge indices retain their original identities, including the
implicit final edge. Editing that edge updates the last and first stored vertices;
review both adjacent edges before Apply. The polygon must have at least three finite
vertices with no repeated closing point or consecutive duplicate vertices, including
the wraparound pair. Edits creating those conditions are blocked without rewriting
the source. This preserves polygon connectivity; it does not define or verify a room.

Native path numeric edits support absolute M, L, H, V and Z commands, including
independent subpaths and implicit lines after a move. The editor proves the complete
command/vertex model against extracted edge IDs and endpoints first. Shared vertices
change only within their written subpath; coincident points in another move subpath
stay independent. Supported paths serialize with M/L/Z and keep edge order/count,
attributes and reference IDs. Relative commands, curves, unconsumed syntax and
degenerate/duplicate closing edges require explicit source review and are blocked
from numeric editing. Stored declarations remain stale until reviewed again.

Geometry review rejects unrecognized path characters and malformed separators,
nonempty paths without an initial M/m, and nonfinite results. Valid absolute/relative
linear paths retain their original segment identities. Checker1.4.1 reports identify
these checks. Older saved checker runs remain readable and unchanged but are marked
for rerun; matching project/source state alone does not make an older engine current.

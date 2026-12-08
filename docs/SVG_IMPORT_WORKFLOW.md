# Architectural SVG replacement

The latest nonempty architectural SVG selection owns the read. An empty chooser event
leaves that selection pending. Before the file is read, the chooser captures project
object and revision identity, exact project contents, raw SVG and visibility and lock
policy. An obsolete read or error is ignored before parsing or publishing feedback.
Starting a newer source or correction review, an eligible numeric preview or a scale
handle gesture also supersedes a pending read.

Successful replacement clears the previous selection and resets zoom. The transaction
replaces the source and view box and clears object settings, items, comments and
calibration. Project metadata and media references are retained. Existing binding,
asset, sanitization, lock and validation checks still apply.

The editor saves one undoable replacement, then attempts one current consistency
report. If computing or saving the report fails, the editor keeps the replacement and
prior evidence and directs the user to **Review consistency → Run current revision**.
Display failures are reported separately. Undo retains the report as stale evidence,
and Redo restores the source revision to which it belongs.

The regression suite drives the production-bound controls using fabricated files
and fixture-only XML, DOM, rendering and storage adapters. Native file chooser
delivery, browser XML parsing and visual acceptance remain separate acceptance checks.

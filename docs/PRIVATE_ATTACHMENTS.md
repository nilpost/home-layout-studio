# Selected private files

Saved editor metadata may contain `privateAttachmentManifest`, with exactly
`version` (1) and `records`. Each record has exactly `id`, `projectId`,
`assetId`, `storageKey`, `name`, `kind`, `mime`, `reportedMime`,
`size`, `sha256`, `importedAt`, and `provenance`. The provenance literal
is `user-selected-local`. The database is
`home-layout-studio.private-attachments`, version 1, store `files`.
Records point to immutable copies keyed by project ID and a fresh UUID.
Detach and Undo keep previous bytes. Delete requires detaching files first.

Full backups with active files use exactly `privateAttachmentBackupVersion`
(1), `project`, `privateAttachmentManifest`, `attachmentBytes`, and
`mediaSha256`. The inner project is the legacy backup with no attachment
fields. Attachment payload entries contain exactly `id` and canonical
`base64`. Transport digests are an ordered array for photos, original source,
then original raster. All SHA-256 digests use 64 lowercase hexadecimal
characters. The envelope keys are reserved at the legacy project
root alongside the existing asset and correction namespaces. Mixed envelopes,
ambiguous duplicate JSON fields and extra envelope/manifest fields are rejected.
Older editors reject the envelope because it has no top-level schemaVersion.
Projects without active files export the legacy format.

Text accepts an empty reported MIME or `text/plain`. Markdown also accepts
`text/markdown` or `text/x-markdown`. PDFs accept an empty MIME or
`application/pdf` and a PDF 1.0–1.7 or 2.0 header at byte zero.

Limits are 256 KiB per UTF-8 text/Markdown file, 8 MiB per PDF, 16 MiB raw
attachment bytes and 64 active records per project. The final indented JSON
limit is 80,000,000 JavaScript code units. File and MIME checks define the
accepted formats. Digests verify stored or transferred bytes. PDF headers
and digests provide no safety or authenticity certification.

Inspection uses plain text or PDF metadata, and downloading requires an
explicit action. Local browser origin/profile storage does not provide
hosted project authorization. Metadata and byte writes span separate
stores. A failed or superseded save can leave unreferenced bytes. Keep
original files and existing backups, including when a project exceeds
the complete backup limit.

In **Project assets**, select the asset and use **Compare local file with**
on a saved file's row. The separate chooser checks the selected file against
the row's recorded byte length and SHA-256. Exact bytes match after a rename.
A same-name, same-size edit differs if its digest changes. Cancel clears the
comparison status. The selected bytes stay transient and can be compared even
when the project has reached its attachment capacity. Use **Inspect** or
**Download** to check whether the saved bytes are available and intact.
A comparison makes no claim about authenticity, meaning, or the current source.

Isolated native checks with fabricated files exercised chooser preview and
cancellation, inert inspection, exact byte downloads, Save/Undo/Redo,
detach/Undo, delete protection, normal and read-only recovery backups,
fresh-origin restore/reload, corrupted-byte rejection and overlapping asset
IDs across projects. Existing project evidence and source-field authority
were preserved. This was fresh browser-origin storage, not a separate new
browser profile or a cross-browser certification.

One initial cold load failed closed for an unavailable existing editor
dependency; the supported reload recovered. Its cause was not established.
Controlled asynchronous reads, aborted transactions and quota failures
remain separate production-adapter tests. Household acceptance, deployed
authorization, larger-project preservation and cross-store crash atomicity
remain unverified.

# Plan-90 04.4: batch acceptance migration (not yet implemented)

The existing synchronous localStorage journal API compares durable bytes before writing, explicitly not an atomic cross-tab compare-and-set; a memory-only fallback can return success. Previous versions and current individual/analytics writers do not use a common Web Lock. The read-only multi-file preview is intentionally not a batch importer.

## Required future writer contract

Implement a shared async API in classroom.js, coordinated with the classroom-analytics.js owner:

```js
const result = await app.mutate({
  sessionId, stage, expectedRevision, requireDurable: true
}, (draft, context) => {
  // Edits are made ONLY to the private cloned draft under the common lock.
  // Return a small outcome descriptor; never run external storage effects here.
  return { acceptedRows, affectedCodes };
});
```

It returns a discriminated outcome such as `{ ok, durable, reason, metadata }`. No caller may mutate the object obtained from getState() or invoke the old synchronous save() afterward. Existing canEdit() is a read-only gate, not a lock. All production writers must be migrated together before enabling batch commits. Old API should fail closed for mutations after migration, not silently claim successful persistence.

- One exclusive Web Lock name shared by journal creation, roster add/remove, stage scores, participant/course/demo deletion, JSON restore, individual scenario report, quiz import, manual analytics/topic changes, consent enable/revoke and batch. Acquire and read the exact current journal/consent inside the lock; compare preview revision and context before any change. On mismatch return stale and keep editable user input. Use immutable normalized draft; validate full candidate through core.normalizeState before write.
- Single durable journal key write for a batch is the transaction boundary. A quota/security/lock rejection must not replace accepted in-memory state or claim any new rows. Ordinary existing single report memory-only fallback can remain only as explicitly temporary state with warning, never as a successful durable batch. For batch require verified consent persisted, real localStorage read/write and Web Locks; missing safeguards disable commit.
- Consent revocation removes consent/journal inside the same lock, hides UI immediately when revoked; partial removal is reported truthfully and cannot be revived from stale memory. If the architecture needs all-or-nothing two-key journal/consent and pult persistence, use one transactional store (e.g. IndexedDB migration), not pseudo-atomic localStorage writes.
- Pult uses a separate key/owner. Batch cannot atomically mark both journal and pult with two localStorage calls. Initially either restrict batch to independent assignments (known board-bound reports remain individual) or use an explicitly separate idempotent reconciler after durable journal commit; show unmarked pult outcomes honestly. Binding validator must be called on current board snapshot before commit. No claims of completed pult action without confirmation.
- Selected session, practice stage, consent, timestamped snapshot, incoming file generation, duplicate report IDs and target conflicts must be revalidated under lock at commit. Batch writes only eligible new rows; conflicting replacements remain individual and require explicit confirmation. Summary counts must never show raw file names or participant personal data.
- Older already-open JS does not honor newly added locks. Version markers alone cannot stop it; disclose that current-version cooperating tabs are protected but old-version tabs must be closed/reloaded before batch writes. If unconditional protection from old code is needed, migrate to a distinct transactional storage key/store and define an explicit legacy migration protocol; never pretend a same-key lock makes old tabs safe.
- Review all call sites: classroom.js consent handler, create/bulk/roster score/delete/demo/restore/scenario import/reset, and classroom-analytics.js saveChange() + quiz receipt import + manual selectors. classroom-live.js currently calls canEdit but updates separate board keys. Audit tests/fixtures expecting synchronous save and public interfaces before replacing. Coordinate with pilot owner; do not modify their file in parallel.

## Pre-publication acceptance
Real two-tab tests for batch vs batch, batch vs single report, batch vs manual score/analytics, batch vs consent revoke, batch vs session/stage selection change, lock denial/absence, quota failure, corrupted durable data, old non-cooperating tab limitation, 20 synthetic reports and conflict categories. Verify exact stored rows, unchanged old/pult records where applicable, no partial silent mutation, explicit cancel leaves bytes exact, and correct report counts after refresh. Exercise RU/EN/ZH, mobile, offline. Independent review and release signing/publishing are separate.

Pilot owner audit: analytics currently mutates live student objects for manual pre/post scores, rubric topic set/delete, and quiz result replacement/addition before the sync save call. Context guards based on object identity must become stable session/student IDs + request token + stage/revision; confirmation and file I/O remain outside lock; revalidate token, selected target and exact durable revision inside lock. A separate pult failed-persist/idempotency defect is being worked by the pilot owner; that does not establish cross-key atomicity. Pult journal-change cleanup and consent revocation need the same serialization policy in the later coordinated wave.

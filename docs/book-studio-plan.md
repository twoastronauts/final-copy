# Final Copy Book mode · Windows implementation handoff

**First Windows release.** Deliver the complete book-writing suite in one release. It includes writing, chapter organization, planning boards, formatting, flowing illustrations, goals, version history, local comments, PDF and EPUB. An author must be able to finish the book offline without an account.

**Writing model.** Stay close to Reedsy Studio. All books use flowing text. Interior art follows the prose. Keep custom trim sizes, editable single pages and facing spreads, plus separate front and back covers. Preserve Script mode, existing working files and offline recovery.

## Prompt for a fresh coding session

> Implement the Windows Book suite in the Final Copy checkout. Read the start of docs/book-studio-plan.md through “First playable example”, then only the next task and its checks. Inspect git status, find the named symbols and keep existing user changes. Work in the order below, testing each change. Continue within the available budget. Mark any unfinished check and its dependency in Progress. Resume with the next unblocked task. Stop at the Windows release check. Leave hosted Book features, uploads, distribution, replacement of the installed app and Mac builds for separate requests.

**Resume here.** The first Windows implementation is partial. Start with W3a and the remaining W1–W2 checks, then W4 and W5. Read Progress before editing. Preserve the working offline features.

**Proposed order.** W1 → W2 → R1 item 1 → W3a → W3b → W4 → I1a → W5 → W6 → W7 → W8 → R1 item 2 → E1 → I1b → R1 item 3 → Windows release check. These are development steps within one release. Complete R1 item 1 before adding private data. R1 item 4 belongs to a later release.

## First playable example

Open an existing mixed script and novel. Choose Book. Click the second chapter called “The Crossing”. Select “cold harbor” and italicize it. Switch to Pages, check the same passage on an 8 × 8 spread, then switch back and press Ctrl+Z. Only the italic should disappear. Reopen the saved file and switch to Script. The screenplay must still be there.

**Proposed workspace**

| Left sidebar | Writing area | Right tool strip |
| --- | --- | --- |
| Manuscript and Boards | Book title, save state, Pages and Export | Insert and Find |
| Front matter, Body and Back matter | Clickable chapter title and an uncluttered column of prose | Review, Timeline and Goals |
| Current chapter and nearby sections | Formatting appears beside selected text | Display settings and Focus |

Open directly into the manuscript. Put recent books, New book and Import on the existing welcome surface. Keep the current document tabs. Show only working tools. Collapse either side and bring it back with a labeled button. On narrow windows use one drawer at a time. Keep menus inside the window and return focus to the caret after dismissal.

The proposed writing column is about 68 characters wide. Start with a readable serif face and generous leading. Use Final Copy’s existing colors and icons. Derive editor text size, line spacing and theme from local preferences. Keep trim, margins, covers and print type in the edition settings. Increasing the writing font must leave the printed page count unchanged.

## How the existing app fits

Start from the inspected baseline `bd15e26`. Search by symbol if line numbers have moved. Paths marked “new” are suggestions.

- `src/App.tsx` owns document tabs, mode switching, `updateBook`, shortcut routing, saving and print actions. Keep this file focused on routing. The Book editor already has its own undo history.
- `src/components/BookEditor.tsx` owns the ProseMirror schema, editor view, selection, page measurements and cover uploads. `BookControls.tsx` has Find and the page picker. `book.css` and `workspace.css` control the viewport. Reuse the existing editable column renderer for Pages.
- `src/core/types.ts` defines `BookSettings.content`, one ProseMirror document. `src/core/book.ts` normalizes settings, counts text and generates reading-copy HTML. `src/core/layout.ts` routes print output. Keep one manuscript shared by navigation, editing, Pages and export.
- `src/core/model.ts` and `src/core/fdx.ts` load the document and store book data in `FinalCopyData`. Preserve native script content, unknown XML and original IDs. An FDX with Final Copy data is a working file. Do not assume other apps retain that extension.
- `electron/main.ts`, `preload.ts`, `storage.ts`, `versions.ts` and `src/versions.ts` cover validated file access and recovery. Reuse the save, backup, conflict and recovery paths. Check the final encoded size. Several individually valid images can exceed the current 50 MiB desktop file limit.

## W1 · Navigate the existing book

**Read first** — `BookEditor.tsx`, `BookControls.tsx`, `book.css`, `tests/ui/workspace.spec.ts`. Add a pure `src/core/bookOutline.ts` and a small `src/components/BookOutline.tsx`.

1. Make an original test book called Harbor. Give it a paragraph before the first heading, two identically titled H1 chapters, an H2, rich text, a hard break, a forced page break, a small body image, both covers and an 8 × 8 trim. Include a script-only marker and an unknown XML element in the test document.
2. Walk the current ProseMirror document by node position. Return the label, level, start and end for each entry. A chapter ends at the next H1 or the document end. Group initial prose under “Opening”. A book with no headings still has a navigable entry. Never insert that label into the book.
3. Render a collapsible Manuscript list beside the current Pages editor. Click or activate with Enter to select the correct heading, focus the editor and reveal it. Highlight the current entry as the caret moves. Update positions after edits. Do not use titles as keys.
4. Prove the two identical titles lead to different paragraphs, including after adding a sentence above them. Opening the sidebar or jumping must leave a clean document clean, add no undo entry and preserve the existing file on a no-edit round trip.

**Evidence** — new `tests/book-outline.test.ts` and `tests/ui/book-studio.spec.ts`. Run the focused checks at the end of this handoff. W1 changes navigation only and needs no file schema migration.

## W2 · Write in a continuous manuscript and return to Pages

**Start** — `BookEditor.tsx`, `BookControls.tsx`, `book.css`, `workspace.css` and the Book branch in `App.tsx`.

1. Keep one mounted editor host for the active book. Change the wrapper and CSS between Manuscript and Pages. In Manuscript remove the column width, strip translation and clipped page window. Use ordinary vertical scrolling. Restrict column measurement, page transforms and caret-to-page arithmetic to Pages.
2. Default to Manuscript. Remember each view’s scroll position per tab. On a switch, prefer the current selection over stale scroll coordinates. Make Find reveal the current result. Route Ctrl+G into Pages and focus “Go to page” after mounting. Preserve Ctrl+F, Ctrl+B/I/U, undo, redo and the Book text accessible name.
3. Keep the Pages view editable. With no cover show blank | 1, then 2 | 3. Let the front cover stand alone on the right when present. Begin the numbered interior on the right independently. Put the back cover after the interior. Show one page or one pair at a time. Resize to fit and never require horizontal scrolling through the book.
4. Move layout controls into Pages or Export. Add screen preferences and Focus. Keep view choices out of document history, autosave and print settings. Update existing UI tests to open the right controls and retain their assertions.

**Pass** — run the first example. Find the second occurrence of “moonlight”, switch views ten times and type again without losing selection or duplicating text. Compare a reading PDF before and after changing display size. Check equal page dimensions, text and breaks.

## W3 · Make chapters editable and movable

**Start** — `bookOutline.ts`, `BookOutline.tsx`, `BookEditor.tsx`, `src/core/types.ts`, `model.ts`, `book.ts`, `fdx.ts`. Split this work into two changes.

- **W3a · Identity and storage.** Add optional stable block IDs and section attributes to the schema. Validate before normalization. Derive temporary identifiers for old files until the first real edit. Keep IDs on moves and give copies fresh IDs. Reject duplicate IDs, invalid nesting and unsupported versions safely. Preserve the original file and offer recovery or a copy if the manuscript cannot be decoded. Never save a fallback empty book over it.
- **W3b · Author actions.** Add chapter, rename in the heading, split at the caret, move by handle or Move up/down, and remove with Undo. Keep the lead-in, subheadings, images, marks and breaks attached to the right chapter. Map the caret relative to its moved block. Commit a structural action as a single, isolated history event. Keep generated chapter numbers separate from typed titles.

**Pass** — split a marked sentence halfway, move the new chapter above its sibling, undo twice and compare the original content. Redo, save as FDX and FCX, reopen and verify IDs, ordering, both covers, script marker and unknown XML. Check a future-version fixture and a malformed book without overwriting either.

## W4 · Format at the selection and insert at the caret

**Start** — `BookEditor.tsx`, a new `BookSelectionTools.tsx`, `BookControls.tsx`, `book.ts`. Keep menu, keyboard and toolbar commands on the same editor actions.

- Start with a floating selection bar for bold, italic, underline, strikeout, heading, subheading and alignment. Preserve focus while clicking, constrain placement near all window edges, support keyboard access and dismiss with Escape. Respect IME composition.
- Add quote, ordered and unordered lists, and safe links. Then add Insert actions for a semantic scene break, an image in the manuscript flow with a caption and alternative text, and endnotes with backlinks. Keep scene breaks distinct from page breaks. Update the schema, paste parser, text extraction, validation, storage and output renderer together for each new type.
- Before accepting an image, validate its decoded dimensions and type. Check total serialized bytes including embedded covers and XML overhead against save and recovery limits. On failure leave the prior draft intact and offer a smaller image. Test with an image that crosses the total limit.

**Pass** — use keyboard and pointer paths. Paste mixed styles with smart quotes, Unicode and an unsafe link. Undo and redo in the same session, then save, reopen and print. Compare the resulting text, semantics and structure. Report unsupported content in the import review. Never fetch external image URLs during file open.

## W5 · Organize a whole book

**Start** — `bookOutline.ts`, `BookOutline.tsx`, `book.ts`, `types.ts` and `fdx.ts`. Reuse the IDs from W3. This completes the structure work in B2 of `docs/publishing-plan.md`.

- Group chapters into parts. Add Front matter, Body and Back matter. Offer title, copyright, dedication, contents, prologue, epilogue, acknowledgments, author information and custom sections. Toggle inclusion separately for print and ebook. Keep excluded material editable.
- Derive linked contents from the visible chapter order with optional subheadings. Calculate print folios after layout. Rebuild links after reorder. Base manuscript goals on body prose by default, with separate totals for chapter, selection and whole book.

**Pass** — move a chapter to the back, hide the dedication in one edition and reopen. Check both contents lists, chapter numbers, links and total counts. Exclusion must never delete prose.

## W6 · Start a book or bring in a draft

**Start** — welcome and recent-file actions in `App.tsx`, `electron/main.ts`, `electron/preload.ts` and a new `src/core/bookImport.ts`. Deliver the local bookshelf first, then DOCX and ODT one at a time.

Show local recent books with cover, title, date and a way to resume. Keep New book immediate. Preview detected chapters, text before chapter one, images and unsupported features before import. Prefer heading styles. Offer a reviewable fallback for “Chapter 1” labels. Reject unsafe archive sizes and remote resources. Create a new unsaved book and leave the original intact.

**Pass** — cancel without creating a tab. Import a small styled novel, one with no headings and one with embedded art. Compare section order, rich text and visible warnings after reopening. Test a missing recent file. Review dependency licenses before adding a parser.

## W7 · Keep research beside the manuscript

**Start** — new `src/components/BookBoards.tsx`, `src/core/bookBoards.ts`, `types.ts`, `fdx.ts` and `src/collab/shared.ts`. First protect the document boundary in R1.

Create Boards and folders for characters, places, scenes and research. Create, edit, duplicate and drag cards. Pin one to the side and edit it while writing. Add list view, typed attributes and links between cards after basic cards survive save and reopen. Reuse accessible card controls where practical. Keep Book cards separate from screenplay beats.

**Pass** — pin a character, change a detail, move a card between folders and reopen. Confirm edits, links and order survive. Put a unique private phrase in a card and check that it stays out of a shared script session. Repeat the privacy check on the PDFs and EPUB at the Windows release check, once those exports exist. Label the editable working file as containing private material.

## W8 · Set a pace and recover a draft

**Start** — `App.tsx`, `book.ts`, `src/versions.ts`, `electron/versions.ts` and two small Book panels. Implement Goals and Timeline separately and include both in the first release.

- **Goals.** Set target words, deadline and writing days. Show today's net progress and remaining pace. Round remaining words divided by remaining scheduled days up to the next word. Count today if scheduled. With 12,001 words left and six days show 2,001. Show Completed or Overdue instead of dividing by zero. Add period goals and timed sprints without changing screenplay page goals.
- **Timeline.** List local snapshots by day. Star a milestone and protect it from rotation. Compare the selected version with the current draft. Before restoring, checkpoint the current state and explain the scope. For a mixed file restore only the book unless the user explicitly chooses the whole file. Keep Ctrl+Z local to normal editing. Preserve crash recovery when scheduled AutoSave is off.

**Pass** — start with 12,001 words remaining across six writing days. Write 2,001 and advance the test clock to the next writing day. The goal should now be 2,000 per day. Test a skipped day and an overdue deadline. Restore yesterday’s book, reopen it, then return to the pre-restore version. Confirm an unrelated script edit and a starred snapshot survive.

## R1 · Protect drafts, then support feedback

**Start** — `src/collab/shared.ts`, `client.ts`, `App.tsx`, `src/core/publishing/readerDraft.ts` and `tests/collab.test.ts`. Do the first item before adding private Book metadata. Test every boundary with different private sentinel strings.

1. The current session writer syncs settings and source XML. Both can contain the book. Build an explicit list of shareable script fields. Exclude the book, private records and embedded source XML from initial and incremental updates. Merge session changes back without erasing local Book data. Check old session compatibility and saved copies. Keep private content out of logs. Pass when a mixed document and a second client exchange script edits without any private marker in the shared state or loss of local data.
2. After W3, anchor local comments to stable block IDs and offsets. Map ranges through edits. Keep replies and resolved threads. In a test, comment on a phrase, type above it, split the paragraph, move the chapter and reopen both FDX and FCX. Verify the same phrase, replies and resolved state. Delete the whole phrase, save and reopen. The detached thread must remain accessible. Check that accepting, rejecting and undoing a tracked suggestion change only its intended range.
3. After W5 and E1, create a local PDF proof of chosen chapters from an allowlist. Preview exactly what the reader will see. Include only the intended text and assets. Test a selection of one chapter in a mixed book and script file. Check text, images, navigation and metadata for any unselected chapter, hidden section, private note, review history, deleted text or script content.
4. **Later release only.** Follow the separate publishing plan for private invitations, hosted reader links, public sharing and discovery. For live Book editing use a shared text structure with per-author undo and reconnect support. Never send a whole book as a single settings value.

**Later online checks** — verify expiry and revocation on the hosted reader. Two clients edit the same chapter while one goes offline. Reconnect and undo one author’s edit while keeping the other’s. This work is independent of the first Windows release.

## E1 · Format and export an edition

**Start** — `src/core/book.ts`, `layout.ts`, `BookEditor.tsx`, `electron/main.ts`, `tests/ui/print.spec.ts` and B1–B3 in `docs/publishing-plan.md`. Build the outputs separately. Reuse existing Print and Save PDF until their replacements pass.

1. Offer a small set of original type presets and preview a real chapter with the current book’s content. Store print typography, trim, gutters, page numbering, running heads, chapter openings, ornaments and cover choices separately from display preferences. Let the author cancel without changing the edition.
2. Retain the reading PDF with optional front and back covers. Add a separate single-page interior PDF. Mirror the inside margin, suppress unwanted headers on opening pages and respect deliberate blanks. Use the same edition rules for preview and print. Verify actual exported geometry beyond the CSS preview.
3. Build reflowable EPUB 3 from the semantic document. Include language, title, author, navigation, front cover, accessible images and endnote links. Exclude print folios, running headers and printer marks. Check font permissions, run EPUBCheck and open the output in a reader at two text sizes.

**Pass** — a no-bleed 8 × 8 interior measures 576 × 576 PDF points. Changing the cover must leave the interior numbering intact. Inspect pages 1, 2, 3 and the last page for mirrored margins, breaks and missing lines. Check every contents link. Keep provider submission, spine templates and storefronts in B5–B6 and the wider publishing plan.

## I1 · Illustrations that flow with the text

**Agreed behavior.** Novels and illustrated books share one layout model. An interior image moves with the surrounding text. A spread shows the result of pagination. Keep front and back covers independent of the manuscript.

- **I1a · After W4.** In `BookEditor.tsx`, `book.css` and `src/core/book.ts`, keep the image, optional caption and alternative text together in manuscript order. Retain existing image nodes on open. Reordering a chapter moves its artwork too. Derive the page from the text flow. Never save a page number or canvas coordinates as the position of an illustration.
- **Page fit.** In Pages, if the image and caption fit on a fresh page but do not fit in the space left, move them together. Preserve proportions. Scale oversized art to the available area without cropping. If the caption still cannot fit, show the issue and preserve every word. Respect explicit breaks. Recalculate after an edit, image load or change to print settings. Screen zoom alone must leave pagination unchanged.
- **I1b · After E1.** Reuse the same reading order in `book.ts`, print preview, PDF and reflowable EPUB. Check B4 in `docs/publishing-plan.md`. Verify print geometry separately from EPUB, where the reader controls page size. Keep 8 × 8, single pages, facing pages and covers available. Skip fixed frames, coordinate controls and a layout chooser.

**Pass** — prepare an 8 × 8 book where an image and caption just fit on page 6. Add one line above them. Both move to page 7. Undo returns both to 6. Redo, save and reopen FDX and FCX. Check for one image and one caption in the same reading order in both views. After E1, check the PDF at two zoom levels and change the EPUB reader’s text size. Verify no clipped, detached or duplicated content.

## Windows checks and handoff

These checks are instructions for future work. Use the package scripts from the project root. The two test files proposed in W1 are new. Run the tests for each step as you work. Run the full checks once the steps come together.

- W1 and later focused tests — `npm.cmd test -- tests/book-outline.test.ts tests/workspace.test.ts`. Include `tests/native-fdx.test.ts`, `tests/versions.test.ts`, `tests/collab.test.ts` or `tests/publishing.test.ts` when those paths change.
- Before browser checks — `npm.cmd run build`. Playwright uses the built app. Run `npm.cmd run test:ui -- tests/ui/book-studio.spec.ts tests/ui/workspace.spec.ts --workers=2`. Add `tests/ui/print.spec.ts`, `tests/ui/typing-history.spec.ts` and `tests/ui/typing.spec.ts` for print or editor changes.
- Before the Windows release check — `npm.cmd run check`. Check Windows at 100%, 125% and 150% scaling, narrow and wide windows, both themes and keyboard access. Use the desktop build to verify file dialogs, recovery and PDF export. Test the packaged app in an isolated Windows environment and keep the author’s working installation intact.
- Exercise a 100,000-word document and record input delay, chapter navigation and save time against the baseline on the same machine. Profile repeated JSON conversion and full book measurement if typing lags. Keep saves and recovery current even if nonessential counts are deferred.

## Windows release check

Use the same Harbor manuscript throughout. Keep the packaged Windows app offline from launch through recovery and export. Run the separate script session privacy check with two local clients. Record the build, results and any failure under Progress. Every row must pass before the suite is ready.

| Step | Evidence to record |
| --- | --- |
| Write offline | Launch without a network connection, create a book, import a sample draft, edit two same-named chapters and switch between Manuscript and Pages. Undo affects only the last edit. |
| Organize and illustrate | Reorder a chapter, check the contents links and run the page 6 to 7 image test. Confirm the image and caption move together and the covers stay independent. |
| Plan and review | Pin and edit a card, meet a daily goal, reply to a local comment and resolve it. Save, close and reopen. All four states survive. |
| Recover | Restore a version and return to the newer draft. Recover after an interrupted save. Verify the script, unknown XML and private notes survived. |
| Export | Reopen the reading PDF, interior PDF and selected-chapter proof. Check the 8 × 8 interior dimensions and page order. Validate EPUB 3 with EPUBCheck and inspect navigation and images in a reader. |
| Protect private work | Check the PDF and EPUB contents, metadata and embedded assets for the private test strings and excluded images. Check the existing script session separately. No Book content may enter it. |

## Reference behavior

- [Studio editing and navigation](https://reedsy.com/studio/resources/book-writing-software-faq/) describes selection formatting, sidebar chapter moves and display settings independent of exports. A continuously scrolling manuscript is a proposed Final Copy interpretation. Exact scrolling across chapters has not been verified.
- [Manuscript import and structure](https://reedsy.com/studio/resources/how-to-format-an-ebook/) and [print formatting](https://reedsy.com/studio/resources/how-to-format-a-book/) inform section controls, automated contents, themes and export. Custom 8 × 8 spreads are a Final Copy requirement.
- [Boards](https://reedsy.com/studio/plan-a-book/), [Timeline](https://reedsy.com/studio/write-a-book/), [writing goals](https://reedsy.com/studio/resources/writing-goals/) and [review workflows](https://reedsy.com/studio/resources/collaborative-writing-tools/) describe the related author tools. Use original Final Copy artwork and copy. Keep Boards private by default.

## Progress

- W1–W3b partial. BookOutline, BookEditor and book.css provide a continuous view, editable Pages, heading navigation, chapter creation, splitting and moves. Test coverage includes duplicate titles, moves and undo. Finish persistent IDs, malformed file handling, drag reorder and view scaling checks.
- W4–W6 and I1 partial. Image captions and descriptions, basic DOCX and ODT import into a new tab, PDF and EPUB output work for the tested examples. Finish advanced formatting, richer import, front/back matter, linked print contents, edition controls and image pagination checks.
- W7–W8 and R1 partial. BookDesk includes editable boards, day-based goals, local comments, replies and suggested replacements. History opens the existing recovery dialog. Complete linked cards, starred versions, comparison and book-only restoration. New script snapshots omit Book settings and raw XML. Test migration of old sessions and full privacy coverage.
- Windows evidence. TypeScript build, 30 unit tests and 19 browser tests passed. Isolated packaged app saved and reopened FDX, exported EPUB and produced a 576 × 576 point interior. After adding chapter selection, rechecked a packaged proof containing the requested text and excluding the other chapter. EPUBCheck, large manuscript performance, full recovery and release checks remain open. No distribution or installation changes.

Record the task ID, files changed, checks run and actual result, remaining issue and next task. Keep entries short. A checked task requires evidence. Keep unverified Windows behavior explicit.

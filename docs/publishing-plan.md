# Final Copy publishing and script registration

Implementation handoff for the Windows app. Start with the next unchecked item below. To save context, use the section headings and the progress line instead of loading this entire plan on each turn. This document is a plan. Start coding when the user asks for implementation.

## Read first

**Baseline.** Start from Final Copy 1.0.24 at `bc75a69`. Check `git status -sb` and the current version before editing. Keep user changes. This file contains enough context to start a fresh chat without the prior conversation.

**Decisions.** Keep the GPL-3.0-only desktop editor free, local and usable offline. Prioritize Windows. Support both Script and Book. Include private review, public links and a searchable discovery catalog. Build publishing in three stages, with guided exports first, direct partner submissions second and a Final Copy store with delivery and royalty reports third.

**Proposed defaults.** Start with a screenplay PDF and registration handoff. Use US providers as examples. Keep every work private until the author explicitly releases it. Public links and discovery are separate choices. Everything below is a proposed design unless covered by the decisions above. Record new user choices here.

**Work in small increments.** Read just this section, the next item and its referenced files. Search long lines in `src/App.tsx` by symbol. Avoid wholesale rewrites, repeated research and new frameworks. Continue through independent local items within the user's current request and budget. Skip a blocked integration and record its dependency. Before a handoff, check off only verified items and update the progress line with the next action, test results and any blockers. Keep this file short.

**Progress.** S1 implemented locally. The reader export is available from File → Prepare reader PDF, uses the focused script pane, previews the same HTML sent to the PDF exporter, and strips private project data. Unit and browser coverage passes. Electron packaging and installed verification remain before calling this milestone complete. Next is S2.

## S1 · Export one safe script draft

**User story.** With two scripts open side by side, click in the right script, choose File → Publish → Prepare reader PDF, preview the exact draft, and save a dated copy. Continue writing without changing that copy. This is the first useful deliverable.

1. Trace `command`, `secondaryFocused`, `secondDoc`, the File tools and `exportFile` in `src/App.tsx`. Resolve the focused document using the same rule as Save, before the dialog takes focus. Show the file name, mode, revision label and page count. Support both Ribbon and Classic through the shared command. In Book mode, keep the script action unavailable. Leave ordinary Save, PDF and Print unchanged.
2. Add a pure publishing module under `src/core/publishing/` and a small `src/components/PublishDialog.tsx`. Freeze only the approved content for this export. Build an explicit allowlist of visible paragraphs, styles, required layout settings and selected title material. Do not serialize the entire project or share FDX, source XML, alternate dialogue, notes, hidden outline text, drafts, tracked deletions, board assets, voice memos or the other mode. Review text in headers, footers and contact fields. Make title page, watermark and revision marks explicit choices. If content cannot safely be separated, flag it before export.
3. Reuse `printHtml` in `src/core/layout.ts` on the isolated script. It switches to `bookPrintHtml` when Book is enabled. Inspect `src/components/PrintPreview.tsx`, `electron/main.ts` handlers `printWindow` and `print:pdf`, `electron/preload.ts`, and `src/core/types.ts`. Generate PDF bytes once in the main process. Preview those same bytes with the existing PDF.js dependency and save them through a scoped handle. Dispose on close. Preserve sandboxing and validate sender, payload and limits. Keep file access in Electron main.
4. Use a safe proposed filename such as `Harbor - Reader - Draft 04 - 2026-12-21_142305.pdf`. Use a unique suffix on collision. Save with the existing storage protections in `electron/storage.ts`. Cancel, permission errors and disk failures must leave the original, its dirty flag and prior exports alone. Mark the preview as an earlier draft if the author edits the source.
5. Add focused tests using synthetic content. Put distinct private marker strings in notes, an alternate, the other pane, the Book body, contact fields and source XML. Verify only approved text reaches the generated PDF and metadata. Test dual dialogue, Unicode, repeated filenames, cancellation and a write failure. Confirm preview bytes equal saved bytes, title/watermark settings remain intact and ordinary Save and Undo still work.

**Stop condition.** A user can save and reopen the selected draft in a local Electron build on Windows. This item requires no registration, public URL or server. Keep release packaging separate until requested.

## Stage 1 · Local preparation and guided submission

Work in the order below unless the user changes priorities. Each item should leave a working path. Do not expose buttons for unfinished services.

- [x] **S1. Reader PDF.** Implemented an allowlisted reader snapshot, focused-pane export, title/watermark controls, preview, safe dated filename and regression tests. Electron install verification remains before calling this milestone complete.
- [ ] **S2. Registration assistant.** Reuse S1. Add a private submission record for the exact PDF, checksum, draft, author credits, date, provider, reference and optional proof. Keep it outside FDX, sync and public exports, separate from rotating recovery copies in `electron/versions.ts`. Open only allowlisted official destinations through validated IPC after a click. Show the author where to sign in, review, pay and deposit. Keep passwords, ID documents and cards out of Final Copy. Opening a portal leaves the record Prepared. Distinguish author-reported submission, receipt and certificate. Preserve old filings for later drafts. Verify two filings survive restart and a cancelled handoff creates no submission.
- [ ] **B1. Book export split.** Inspect `src/core/book.ts`, `src/components/BookEditor.tsx`, `BookControls.tsx` and `book.css`. The current PDF includes optional front and back cover pages. Preserve that reading copy. Add a separate interior PDF with single pages, no covers, correct first page on the right, mirrored inside margins and stable page numbers. Verify an 8 × 8 no-bleed page is 576 × 576 points and covers do not change interior numbering.
- [ ] **B2. Novel structure.** Add stable chapter and section IDs, reorder controls, automatic linked contents, front and back matter, per-edition inclusion and a small set of reusable type styles. Reuse existing ProseMirror headings. Preserve existing books without rewriting them on open. Update `src/core/types.ts`, `model.ts`, `book.ts` and validated `FinalCopyData` in `fdx.ts` together. Reorder, undo, save and reopen a mixed book/script file without losing unknown XML, styles or script text.
- [ ] **B3. Ebook.** Export reflowable EPUB 3 with navigation, language, credits, image descriptions, embedded assets and a front cover. Exclude running heads, folios, printer bleed and excluded chapters. Check licenses before adding a ZIP library or embedding fonts. Run EPUBCheck on a Unicode novel and preview a resized chapter in a reader. Provide a separate front JPEG when required. Never rename an EPUB to KPF.
- [ ] **B4. Flowing illustrations.** Use the same flowing manuscript for all books. Keep each interior image and caption in reading order as text reflows. See I1 in `docs/book-studio-plan.md`. Test an 8 × 8 spread where a new line moves the image and caption from page 6 to 7. Check undo, saved files, preview, individual PDF pages and reflowable EPUB. Retain separate covers. For a printer requiring ⅛-inch bleed at the top, bottom and outer edge, verify 8.125 × 8.25 inches (585 × 594 points) and mirror the outside edge. Keep printer marks and bleed out of digital editions.
- [ ] **B5. Wrap cover and checks.** Use the selected provider's template for binding, stock, trim and final page count. Build one back/spine/front cover PDF, reserve barcode space and flag a stale spine after edits. Omit spine text on the short example. Give each issue a page and a fix action. Check actual PDF dimensions, embedded fonts, image resolution, text overflow, color requirements, missing assets and unsupported combinations. Distinguish errors, warnings and checks still requiring a provider proof. Do not claim PDF/X or print compliance from Chromium output alone.
- [ ] **B6. Guided Quick Publish.** Offer one destination at a time. Start with IngramSpark and KDP if confirmed. Collect title, byline, description, language, edition, ISBN when applicable, territories, categories and price. Write a versioned folder with clearly named required files, a metadata sheet and a checklist. Exclude private records. Check exclusivity and duplicate distribution risks. Show a final preview, then open the official upload page. KDP custom paperback supports 8 × 8. Do not offer it as a KDP hardcover. Recheck provider rules at implementation. Verify unsupported sizes never silently resize, and provider acceptance is distinct from local checks.

## Sharing and discovery · Requires S1 or a book export

Design these as optional online features. Preserve offline editing. Use fixtures for development until host, accounts, moderation and cost are settled. The Yjs collaboration room in `server/relay.ts` and `src/collab/` carries editable state. Use a separate boundary for published copies.

- [ ] **R1. Private review.** Preview the recipient's copy before uploading. Bind each invitation to a fixed version. Offer named readers, expiry, revoke, optional download, individualized watermarks and comments anchored to version, page, quote and position. Check permissions on every read and file request. Revoking a link cannot recall downloaded copies. Verify an outsider cannot fetch the file, even with the asset URL. Draft 5 must never replace Draft 4 or move its comments silently.
- [ ] **R2. Public link.** Let the author publish a logline, selected sample, chapter or full work with a byline, optional artwork and explicit download choice. Anyone with the link can see the approved material. Keep this page out of in-app search by default. Let authors publish a new version deliberately, unpublish, and see what remains accessible. Keep private feedback and exact reader identities out of public pages.
- [ ] **R3. Discovery.** Add a separate opt-in listing with author profiles, genre and format filters, search, follows and saved reading lists. A listed project can show only a pitch or sample and invite requests for the full draft. Show the listing as visitors see it before publishing. Provide reporting, blocking, moderation, takedown and cache removal. Test private, unlisted, listed and withdrawn works across search, feeds, previews and direct links. Do not infer legal publication status from a visibility switch.

## Stage 2 · Approved partner connections

- [ ] **P1. Connect one verified partner.** Confirm documented access, supported operations, terms, costs and test environment first. Ordinary KDP and IngramSpark account submission APIs remain unverified. Evaluate PublishDrive for catalog distribution and Lulu for physical fulfillment as distinct services. Keep guided export for unsupported channels. Never automate a login or embed provider secrets in desktop code.
- [ ] **P2. Approve and track.** Show files, rights, cost and destination before the author's final approval. Record provider IDs and status evidence. Handle timeouts without duplicate orders, fees or submissions. Test a rejected file, revoked access, retry and late approval in a sandbox. Never use a live manuscript or spend money during verification.

## Stage 3 · Final Copy Publishing

- [ ] **F1. Author storefront.** Build on R2 and R3. Start with approved samples and verified external purchase links. Keep project visibility, retail availability and checkout separate.
- [ ] **F2. Sales and delivery.** Settle seller responsibility, territories, fees, rights, privacy, taxes, refunds and support first. Use hosted checkout, secure ebook delivery and a verified printer for supported sizes. Test failed payment, duplicate notifications, refunds and failed print fulfillment before launch.
- [ ] **F3. Royalty reports.** Reconcile orders, print costs, platform fees, refunds, currency, author shares and payouts. Give authors downloadable statements. Verify totals against sandbox records before enabling real payouts.

## Independent editor improvements

- [ ] **E1.** In `src/App.tsx` and `src/components/Board.tsx`, preview selected beats and sync by stable ID. Repeating Send to script must create zero duplicates. Respect manual edits and make one sync undoable.
- [ ] **E2.** Check production page locks across long speeches, inserts and revisions in `src/core/layout.ts`, `native-production.ts` and `src/editor/pagination.ts`. Compare editor, saved FDX and PDF page labels.
- [ ] **E3.** Reuse production asset IDs across scenes and generate breakdowns by scene and department. Verify one prop in three scenes remains a single asset.

## Checks and handoff

- Use synthetic fixtures. Run the smallest relevant Vitest or Playwright test first. For example, `npm.cmd test -- tests/print-design.test.ts`. Add tests for new behavior. Run `npm.cmd run build` before browser tests because Playwright serves the built preview. Then use `npm.cmd run test:ui -- tests/ui/print.spec.ts tests/ui/workspace.spec.ts --workers=2`. Run the wider suite at milestone boundaries. Verify native file and PDF behavior in Electron with an isolated profile.
- Before a requested Windows delivery, run `npm.cmd run check`, build, run UI regressions, audit any new dependency licenses and use the existing Windows packaging workflow. Preserve open work. Verify the installed version, desktop shortcut, export and reopen. Avoid repeated packaging for each small edit. Do not upload manuscripts, make real filings, deploy services, update Mac or publish releases as part of planning.
- Record progress in one line above. Give the user changed behavior, checks that passed, remaining uncertainties and next item. No full chat recap.

## Open decisions and references

The three publishing stages and all three sharing modes are agreed. The proposed order, US registry selection, reviewer identity and expiry, hosting and cost, contract access, seller and payout terms still need confirmation where they change behavior. Local export work can proceed once the user authorizes implementation. Keep externally visible actions and fees under the author's control.

The [living brief](https://chatgpt.com/space/page_b3c8570f9ff481919ac8d97f49ce4b70) records product decisions. The [comparison of ten writing tools](https://chatgpt.com/space/page_6fc1058889808191a00eb250a89262c7) contains the research. Use these sources only for the item being worked on.

- Registration options include [WGA West](https://www.wgawregistry.org/regdetails.aspx), [WGA East](https://www.wgaeast.org/mo/script_registration/faq) and a separate [US Copyright Office application](https://www.copyright.gov/eco/faq.html). Check the current rules and fees before showing them.
- Print references include [IngramSpark file rules](https://www.ingramspark.com/hubfs/downloads/Print-Book-File-Guidelines.pdf), [KDP trim sizes](https://kdp.amazon.com/en_US/help/topic/G201834180), [bleed](https://kdp.amazon.com/en_US/help/topic/GVBQ3CMEQW3W2VL6) and [cover templates](https://kdp.amazon.com/cover-templates).
- Digital and partner references include [EPUBCheck](https://www.w3.org/publishing/epubcheck/), [Kindle Previewer](https://kdp.amazon.com/en_US/help/topic/G202131170), [PublishDrive](https://publishdrive.com/pricing) and [Lulu Print API](https://www.lulu.com/sell/sell-on-your-site/print-api).

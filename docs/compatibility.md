# FD13 compatibility and release gates

The Windows manual, product tutorials, toolbar screenshots and the official FD13 screenplay templates guide the implementation. The Screenplay and BBC Screenplay templates inspected during development came from the Mac distribution. Their native XML is useful for interchange tests. Windows host behavior requires separate comparison. Vendor templates, manuals, fonts and screenshots are not redistributed.

| Area | Available in this alpha | Remaining comparison or implementation |
|---|---|---|
| Writing | Contextual Enter/Tab, element shortcuts, blank-line chooser, scene fragments, character completion, automatic parentheses, styled text, Unicode input, undo/redo | Native IME composition sessions, every shortcut and custom SmartType list, complex pasted content, dual dialogue directly editable in columns |
| Layout | Letter/A4, point margins, screenplay element widths, derived breaks, sentence-aware splits, continuation labels, print preview, PDF | Same-font page and line matching against FD13, font changes within individual lines, locked page offsets within long paragraphs |
| Windows controls | Ribbon, Classic menus, floating palette, navigator, ruler, zoom, views and split planning panel | Pixel comparisons on 100/125/150% Windows scaling, full Classic toolbar customization, all dialogs and command placements |
| Files | FDX/FDXT, styled runs, title pages, preserved source XML, native element settings, native note ranges, revision sets, omitted scenes and scene summaries, additional planning data in a Final Copy extension, TXT/Fountain/RTF, text extraction from PDF | Legacy FDR/FDT, FCF and scheduling interchange. Structured imports and unknown references after scene deletion/reordering. Full native board and tag mapping, production-tool interoperability |
| Draft protection | Local recovery, dated restorable FDX versions, content deduplication, explicit saves with previous-copy backup and external-change check | Disk exhaustion, network shares and OneDrive race conditions under real sync load |
| Boards and navigation | Text/image beats, connectors, linked scenes, page goals, lanes, index cards, reorder and summary | Complete structural lines, freeform multi-selection and all Navigator columns |
| Editing and production | Find/replace, spellcheck menu, offline WordNet thesaurus, basic compare/combine, notes, paragraph addition, removal and formatting tracking, scene omissions, numbering, revisions, selective print, tags, reports | Range-based change tracking, extensive revision and locked page scenarios, macro recording and customization |
| Productivity | Timed sprints, daily word count, streaks, statistics, Windows speech and voice assignments | Complete writing-session analysis |
| Collaboration | Self-hosted Yjs relay, approval, chat, reconnect, shared text and board fields, local undo | Four-client whole-app persistence and overlapping rich formatting under interruption |
| Delivery | Windows build scripts, unsigned packages, licenses and source | Certificate signing and reference-machine acceptance |

See the [official Windows manual](https://www.finaldraft.com/downloads/manuals/fd13-user-guide-win-exported.pdf), [Windows toolbar guide](https://kb.finaldraft.com/hc/en-us/articles/28000432078228-What-are-the-different-views-and-toolbars-in-FD13-on-Windows), [illustrated toolbar article](https://www.finaldraft.com/blog/how-to-use-final-draft-the-toolbar), [quick-start tutorials](https://www.finaldraft.com/learn/final-draft-quick-start/) and [official template installer source](https://www.finaldraft.com/support/install-final-draft/install-final-draft-13-macintosh/).

[Reference topics and acceptance exercises](manual-index.md) · [Core tests](../tests/core.test.ts) · [Interaction tests](../tests/ui/) · [Version storage tests](../tests/versions.test.ts) · [Desktop integration test](../scripts/desktop-smoke.mjs)


# Contributing

Choose a command or workflow from docs/manual-index.md. Include the Windows manual page or reference URL, the starting state, the steps a writer takes and the expected visible result. Add original or redistributable fixtures and describe their provenance. Record discrepancies in docs/compatibility.md.

Run npm ci, npm run check, npm run build and npm run test:ui. Changes to saving or Electron IPC should also pass the packaged desktop smoke test. Keep the source XML for round-trip tests. Use a copy of the fixture for destructive operations.

Submit original contributions under GPL-3.0-only. Include notices and upstream sources for new dependencies and assets. Use original icons, templates and sample dialogue.

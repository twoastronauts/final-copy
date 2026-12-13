# Final Copy

## Download Final Copy

| Your computer | Installer |
| --- | --- |
| Windows 11 (64-bit) | **[Download Windows installer (.exe)](https://github.com/twoastronauts/final-copy/releases/download/v1.0.1/Final-Copy-1.0.1-x64.exe)** |
| Mac with Apple silicon (M-series) | **[Download for Apple silicon (.dmg)](https://github.com/twoastronauts/final-copy/releases/download/v1.0.0/Final-Copy-1.0.0-mac-arm64.dmg)** |
| Mac with an Intel processor | **[Download for Intel Mac (.dmg)](https://github.com/twoastronauts/final-copy/releases/download/v1.0.0/Final-Copy-1.0.0-mac-x64.dmg)** |

On Windows, run the installer. On Mac, open the disk image and drag Final Copy into Applications. To check your Mac model, choose **Apple menu → About This Mac** and look for **Chip** or **Processor**.

[Windows portable ZIP](https://github.com/twoastronauts/final-copy/releases/download/v1.0.1/Final-Copy-1.0.1-x64.zip) · [Windows release notes and checksums](https://github.com/twoastronauts/final-copy/releases/tag/v1.0.1)

## About Final Copy

Final Copy is an independent, GPL-licensed screenplay editor for Windows and macOS. Start a screenplay, type a scene heading and press Enter to write action. Tab from action to a character cue, then press Enter for dialogue. Try the original **The Last Light** screenplay from the welcome screen.

The Windows manual and official screenplay templates guide development. Exact Final Draft 13 appearance, pagination, production interchange and keyboard behavior across every case remain unverified. See the [compatibility matrix](docs/compatibility.md) and [manual topic inventory](docs/manual-index.md).

![Final Copy screenplay workspace](docs/writing.png)

[View the Beat Board](docs/beat-board.png)

## Keeping drafts

Ctrl+S saves your screenplay. Save As offers FDX and FCX, the Final Copy extension for the same XML format. Existing files are replaced through a temporary file and the previous contents are kept alongside them with a .bak suffix. If the source changes on disk, Save reports the conflict and lets you save a separate copy.

The **AutoSave** switch beside Save defaults to On and remembers your choice across restarts for all scripts. Turning it off pauses automatic versions while retaining crash recovery and manual saves. Use Ctrl+S to update the original file.

With AutoSave enabled, Final Copy keeps dated FDX versions after three seconds idle, or approximately every thirty seconds during continuous writing. In **File → Version history**, open a version to work in a separate tab. The welcome screen lists versions from all documents, including untitled drafts. **Open versions folder** opens the archive in Explorer. Versions are grouped by a stable document ID, so scripts with the same title stay separate. Names include a readable title, UTC timestamp and content identifier. Identical successive snapshots are skipped. Desktop versions stay on disk until you remove them. History uses the same drive as your account and is subject to available space.

## Build and run

Install Node.js 24, npm and Git. On Windows run:

```powershell
npm ci
npm run build
npm start
```

Run `npm run check` for TypeScript and core tests. After building, run `npx playwright install chromium` and `npm run test:ui` for browser interaction tests. Run `npm run package` to create the unsigned installer and portable ZIP in `release/`. Extract the entire ZIP before opening Final Copy.exe. Run `node scripts/desktop-smoke.mjs` against the unpacked build to exercise native save, version history, PDF and recovery. It writes isolated test files under .local.

## Collaboration

Run `npm run collab` from a source checkout. The default relay listens on 127.0.0.1:4318. In Tools → Collaboration, host a room and share its ID. Other Final Copy users can request admission. The host approves participants. For remote hosts, set FINAL_COPY_HOST, FINAL_COPY_PORT, FINAL_COPY_SERVER_KEY and FINAL_COPY_ALLOW_REMOTE=1. Put the relay behind a TLS reverse proxy and connect with wss. Rooms live in server memory. Save local FDX copies for permanent storage.

## Interchange and licenses

FDX and FDXT carry supported screenplay content. Advanced Final Copy features use an XML extension. Legacy FDR, FDT and FCF conversion requires further work. The desktop app can extract text from a PDF. Review reconstructed element types before using the result. Final Copy uses installed document fonts and bundles Courier Prime.

Application code and original demonstration files are distributed under [GPL-3.0-only](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md), the [dependency inventory](licenses/dependency-inventory.json) and the [font license](licenses/CourierPrime-OFL.txt). Final Draft is a trademark of its owner. Final Copy is independently developed.


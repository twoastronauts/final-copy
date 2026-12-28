import {build} from 'esbuild';
await build({entryPoints:['electron/main.ts','electron/preload.ts','electron/recentPreviewWorker.ts'],outdir:'dist-electron',outExtension:{'.js':'.cjs'},bundle:true,platform:'node',format:'cjs',target:'node22',external:['electron','pdfjs-dist/legacy/build/pdf.mjs'],sourcemap:true});

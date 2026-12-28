// SPDX-License-Identifier: GPL-3.0-only
import {readFileSync} from 'node:fs';
import {parentPort,workerData} from 'node:worker_threads';
import {importFdx} from '../src/core/fdx';
import {previewFields} from './recentPreview';

try{
 const {document}=importFdx(readFileSync(workerData,'utf8'));
 parentPort?.postMessage(previewFields(document));
}catch{
 // Unreadable XML should never prevent opening other files.
 parentPort?.postMessage({kind:'file'});
}

import {describe,it,expect} from 'vitest';
import * as Y from 'yjs';
import WebSocket from 'ws';
import {createRelay} from '../server/relay';
import {writeDocument,readDocument,sharedUndo} from '../src/collab/shared';
import {sampleDocument} from '../src/core/model';
import {defaultBook} from '../src/core/book';
it('keeps book and source XML out of script updates',()=>{
 const shared=new Y.Doc(),remote=new Y.Doc(),doc=sampleDocument();
 doc.settings.book={...defaultBook(),header:'PRIVATE_BOOK'};
 doc.sourceXml='<private>PRIVATE_XML</private>';
 shared.on('update',bytes=>{
  expect(Buffer.from(bytes).toString()).not.toContain('PRIVATE_');
  Y.applyUpdate(remote,bytes);
 });
 writeDocument(shared,doc);
 doc.settings.book.header='PRIVATE_NEXT';
 doc.paragraphs[0].text='Visible';
 writeDocument(shared,doc);
 expect(readDocument(remote)?.paragraphs[0].text).toBe('Visible');
 expect(readDocument(remote)?.settings.book).toBeUndefined();
 expect(doc.settings.book.header).toBe('PRIVATE_NEXT');
});
function peer(url:string){const ws=new WebSocket(url);const messages:any[]=[];ws.on('message',raw=>messages.push(JSON.parse(raw.toString())));return {ws,messages,send:(value:unknown)=>ws.send(JSON.stringify(value)),wait:async(type:string)=>{for(let n=0;n<150;n++){const index=messages.findIndex(m=>m.type===type);if(index>=0)return messages.splice(index,1)[0];await new Promise(r=>setTimeout(r,10));}throw new Error(`Timed out waiting for ${type}`);},ready:new Promise<void>((resolve,reject)=>{ws.on('open',()=>resolve());ws.on('error',reject);})};}
describe('collaboration relay',()=>{
 it('enforces server key and host admission, relays edits/chat, and ends rooms',async()=>{const relay=await createRelay({port:0,serverKey:'test-server-key'});const host=peer(relay.url),guest=peer(relay.url),intruder=peer(relay.url);try{await Promise.all([host.ready,guest.ready,intruder.ready]);intruder.send({type:'host',name:'Wrong',serverKey:'bad',update:''});expect((await intruder.wait('error')).message).toContain('key');const shared=new Y.Doc();writeDocument(shared,sampleDocument());host.send({type:'host',name:'Host',serverKey:'test-server-key',update:Buffer.from(Y.encodeStateAsUpdate(shared)).toString('base64')});const ready=await host.wait('ready');guest.send({type:'join',name:'Guest',serverKey:'test-server-key',sessionId:ready.sessionId});await guest.wait('waiting');const pending=await host.wait('pending');guest.send({type:'chat',text:'not allowed'});expect((await guest.wait('error')).message).toContain('approval');host.send({type:'approve',personId:pending.people[0].id,allow:true});const joined=await guest.wait('ready');const remote=new Y.Doc();Y.applyUpdate(remote,Buffer.from(joined.update,'base64'));expect(readDocument(remote)?.title).toBe('The Last Light');guest.send({type:'chat',text:'Hello'});expect((await host.wait('chat')).message.text).toBe('Hello');const document=readDocument(remote)!;document.paragraphs[1].text+=' Added by guest.';writeDocument(remote,document);guest.send({type:'update',update:Buffer.from(Y.encodeStateAsUpdate(remote)).toString('base64')});const update=await host.wait('update');Y.applyUpdate(shared,Buffer.from(update.update,'base64'));expect(readDocument(shared)!.paragraphs[1].text).toContain('Added by guest.');host.send({type:'leave'});await guest.wait('ended');expect(relay.roomCount()).toBe(0);}finally{host.ws.close();guest.ws.close();intruder.ws.close();await relay.close();}});
 it('merges independent text edits and keeps undo local',()=>{const initial=sampleDocument();const a=new Y.Doc(),b=new Y.Doc();writeDocument(a,initial);Y.applyUpdate(b,Y.encodeStateAsUpdate(a),'remote');const ua=sharedUndo(a),ub=sharedUndo(b);const da=readDocument(a)!,db=readDocument(b)!;da.paragraphs[1].text='FIRST '+da.paragraphs[1].text;db.paragraphs[1].text+=' LAST';writeDocument(a,da);writeDocument(b,db);const au=Y.encodeStateAsUpdate(a),bu=Y.encodeStateAsUpdate(b);Y.applyUpdate(a,bu,'remote');Y.applyUpdate(b,au,'remote');expect(readDocument(a)!.paragraphs[1].text).toEqual(readDocument(b)!.paragraphs[1].text);expect(readDocument(a)!.paragraphs[1].text).toContain('FIRST');expect(readDocument(a)!.paragraphs[1].text).toContain('LAST');ua.undo();expect(readDocument(a)!.paragraphs[1].text).not.toContain('FIRST');expect(readDocument(a)!.paragraphs[1].text).toContain('LAST');ua.destroy();ub.destroy();a.destroy();b.destroy();});
});

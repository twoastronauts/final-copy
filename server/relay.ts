// SPDX-License-Identifier: GPL-3.0-only
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import * as Y from 'yjs';

interface Person {id:string;name:string;color:string;host:boolean;token:string;socket?:WebSocket;}
interface Room {id:string;hostId:string;document:Y.Doc;people:Map<string,Person>;pending:Map<string,Person>;chat:object[];updated:number;}
export interface RelayOptions {host?:string;port?:number;serverKey?:string;allowRemote?:boolean;roomTimeoutMs?:number;maxRooms?:number;}
const colors=['#0f766e','#2563eb','#9333ea','#be123c','#b45309','#047857'];
const token=()=>randomBytes(24).toString('base64url');
const safeKey=(a:string,b:string)=>{const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb);};
const send=(socket:WebSocket|undefined,data:unknown)=>{if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data));};
const publicPerson=(person:Person)=>({id:person.id,name:person.name,color:person.color,host:person.host,online:person.socket?.readyState===WebSocket.OPEN});

export async function createRelay(options:RelayOptions={}) {
  const host=options.host??'127.0.0.1';
  if(!['127.0.0.1','localhost','::1'].includes(host)&&(!options.serverKey||!options.allowRemote))throw new Error('Remote binding requires FINAL_COPY_SERVER_KEY and FINAL_COPY_ALLOW_REMOTE=1. Use a TLS reverse proxy.');
  const rooms=new Map<string,Room>();
  const sockets=new Map<WebSocket,{roomId:string;personId:string;pending:boolean}>();
  const http=createServer((req,res)=>{if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,service:'Final Copy collaboration',protocol:1}));}else{res.writeHead(404);res.end('Not found');}});
  const wss=new WebSocketServer({server:http,maxPayload:12*1024*1024});
  const broadcast=(room:Room,data:unknown)=>room.people.forEach(p=>send(p.socket,data));
  const presence=(room:Room)=>broadcast(room,{type:'presence',participants:Array.from(room.people.values()).map(publicPerson)});
  const pending=(room:Room)=>send(room.people.get(room.hostId)?.socket,{type:'pending',people:Array.from(room.pending.values()).map(p=>({id:p.id,name:p.name}))});
  const snapshot=(room:Room,person:Person)=>send(person.socket,{type:'ready',sessionId:room.id,personId:person.id,resumeToken:person.token,isHost:person.host,update:Buffer.from(Y.encodeStateAsUpdate(room.document)).toString('base64'),chat:room.chat});
  const endRoom=(room:Room,reason:string)=>{broadcast(room,{type:'ended',reason});room.pending.forEach(p=>send(p.socket,{type:'ended',reason}));for(const p of [...room.people.values(),...room.pending.values()])if(p.socket){sockets.delete(p.socket);p.socket.close(1000,'Session ended');}room.document.destroy();rooms.delete(room.id);};
  const interval=setInterval(()=>{const now=Date.now();for(const room of rooms.values())if(now-room.updated>(options.roomTimeoutMs??24*60*60*1000))endRoom(room,'The inactive session expired. Your local document remains available.');},30000);
  interval.unref();
  wss.on('connection',(socket)=>{
    let count=0,windowStart=Date.now();
    socket.on('message',(raw)=>{
      try{
        if(Date.now()-windowStart>1000){count=0;windowStart=Date.now();}if(++count>200){send(socket,{type:'error',message:'Message rate limit exceeded'});return;}
        const message=JSON.parse(raw.toString());
        if(!message||typeof message.type!=='string')throw new Error('Invalid message');
        if(['host','join','resume'].includes(message.type)){
          if(sockets.has(socket))throw new Error('This connection already belongs to a session');
          if(options.serverKey&&!safeKey(String(message.serverKey??''),options.serverKey))throw new Error('The server key is incorrect');
          if(message.type==='host'){
            if(rooms.size>=(options.maxRooms??100))throw new Error('The server has reached its session limit');
            const id=randomBytes(12).toString('base64url');const person:Person={id:token(),name:String(message.name??'Writer').slice(0,60),color:colors[0],host:true,token:token(),socket};
            const room:Room={id,hostId:person.id,document:new Y.Doc(),people:new Map([[person.id,person]]),pending:new Map(),chat:[],updated:Date.now()};
            if(typeof message.update!=='string'||message.update.length>16*1024*1024)throw new Error('Invalid document update');
            Y.applyUpdate(room.document,new Uint8Array(Buffer.from(message.update,'base64')));
            rooms.set(id,room);sockets.set(socket,{roomId:id,personId:person.id,pending:false});snapshot(room,person);presence(room);return;
          }
          const room=rooms.get(String(message.sessionId));if(!room)throw new Error('Session not found or already closed');
          if(message.type==='resume'){
            const person=room.people.get(String(message.personId));
            if(!person||!safeKey(String(message.resumeToken??''),person.token))throw new Error('This session cannot be resumed');
            person.socket?.close(1000,'Resumed in another connection');person.socket=socket;
            sockets.set(socket,{roomId:room.id,personId:person.id,pending:false});room.updated=Date.now();snapshot(room,person);presence(room);if(person.host)pending(room);return;
          }
          if(room.pending.size>=30||room.people.size>=32)throw new Error('The session is full');
          const person:Person={id:token(),name:String(message.name??'Writer').slice(0,60),color:colors[(room.people.size+room.pending.size)%colors.length],host:false,token:token(),socket};
          room.pending.set(person.id,person);sockets.set(socket,{roomId:room.id,personId:person.id,pending:true});send(socket,{type:'waiting'});pending(room);return;
        }
        const entry=sockets.get(socket);if(!entry)throw new Error('Join a session first');
        const room=rooms.get(entry.roomId);if(!room)throw new Error('Session ended');
        if(entry.pending)throw new Error('Host approval is required');
        const person=room.people.get(entry.personId)!;room.updated=Date.now();
        if(message.type==='approve'){
          if(!person.host)throw new Error('Only the host can approve participants');
          const guest=room.pending.get(String(message.personId));if(!guest)return;
          room.pending.delete(guest.id);
          if(message.allow){room.people.set(guest.id,guest);if(guest.socket)sockets.set(guest.socket,{roomId:room.id,personId:guest.id,pending:false});snapshot(room,guest);presence(room);}
          else{send(guest.socket,{type:'denied'});if(guest.socket){sockets.delete(guest.socket);guest.socket.close(1000,'Entry declined');}}
          pending(room);
        }else if(message.type==='update'){
          if(typeof message.update!=='string'||message.update.length>16*1024*1024)throw new Error('Invalid update');
          const update=new Uint8Array(Buffer.from(message.update,'base64'));Y.applyUpdate(room.document,update);broadcast(room,{type:'update',update:message.update,author:person.id});
        }else if(message.type==='chat'){
          const text=String(message.text??'').trim().slice(0,4000);if(!text)return;
          const item={id:token(),name:person.name,text,at:new Date().toISOString()};room.chat.push(item);room.chat=room.chat.slice(-200);broadcast(room,{type:'chat',message:item});
        }else if(message.type==='leave'){
          if(person.host){endRoom(room,'The host ended this session. Save your local copy.');return;}
          room.people.delete(person.id);sockets.delete(socket);send(socket,{type:'ended',reason:'You left the session. Save your local copy.'});socket.close(1000,'Left');presence(room);
        }else if(message.type==='ping')send(socket,{type:'pong'});
        else throw new Error('Unsupported message');
      }catch(error){send(socket,{type:'error',message:error instanceof Error?error.message:'Invalid request'});}
    });
    socket.on('close',()=>{const entry=sockets.get(socket);sockets.delete(socket);if(!entry)return;const room=rooms.get(entry.roomId);if(!room)return;if(entry.pending){room.pending.delete(entry.personId);pending(room);}else{const person=room.people.get(entry.personId);if(person?.socket===socket)person.socket=undefined;presence(room);}});
    socket.on('error',()=>{});
  });
  await new Promise<void>((resolve,reject)=>{http.once('error',reject);http.listen(options.port??4318,host,()=>resolve());});
  const address=http.address();const port=typeof address==='object'&&address?address.port:options.port;
  return {url:`ws://${host.includes(':')?'['+host+']':host}:${port}`,roomCount:()=>rooms.size,close:async()=>{clearInterval(interval);for(const room of [...rooms.values()])endRoom(room,'Server stopped. Your local copy is preserved.');for(const socket of wss.clients)socket.terminate();await new Promise<void>(resolve=>wss.close(()=>resolve()));await new Promise<void>(resolve=>http.close(()=>resolve()));}};
}

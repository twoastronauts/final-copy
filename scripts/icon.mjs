// Original Final Copy monogram. Build one scalable shape into Windows icon sizes.
import {createCanvas} from '@napi-rs/canvas';
import {mkdir,writeFile} from 'node:fs/promises';
const sizes=[16,24,32,48,64,128,256];
const layers=sizes.map(size=>{
 const c=createCanvas(size,size),ctx=c.getContext('2d');ctx.scale(size/64,size/64);
 ctx.fillStyle='#245643';ctx.beginPath();ctx.roundRect(1,1,62,62,12);ctx.fill();
 ctx.lineCap='square';ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.beginPath();
 ctx.moveTo(18,46);ctx.lineTo(18,18);ctx.lineTo(40,18);ctx.moveTo(18,29);ctx.lineTo(31,29);
 ctx.moveTo(45,32);ctx.bezierCurveTo(31,25,25,51,45,45);ctx.stroke();return c.toBuffer('image/png');
});
const head=Buffer.alloc(6+16*sizes.length);head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);let pos=head.length;
sizes.forEach((n,i)=>{const at=6+i*16;head[at]=head[at+1]=n%256;head.writeUInt16LE(1,at+4);head.writeUInt16LE(32,at+6);head.writeUInt32LE(layers[i].length,at+8);head.writeUInt32LE(pos,at+12);pos+=layers[i].length;});
await mkdir('build',{recursive:true});await writeFile('build/icon.ico',Buffer.concat([head,...layers]));await writeFile('public/icon.png',layers.at(-1));

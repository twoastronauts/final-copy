// SPDX-License-Identifier: GPL-3.0-only
// All lighting distances are measured in unzoomed page pixels.
const fragment = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec2 lamp;
uniform float dark;
uniform float room;
uniform vec3 tint;
uniform float brightness;
uniform float lift;
out vec4 pixel;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
// A rounded metal shell with a recessed lens along its upper edge.
float shell(vec3 p){
 vec3 q=abs(p)-vec3(16.,2.,1.8);
 return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-4.;
}
vec3 normalAt(vec3 p){
 vec2 e=vec2(.025,0.);
 return normalize(vec3(shell(p+e.xyy)-shell(p-e.xyy),shell(p+e.yxy)-shell(p-e.yxy),shell(p+e.yyx)-shell(p-e.yyx)));
}
vec3 metal(vec3 p,vec3 ray){
 vec3 n=normalAt(p);
 vec3 r=reflect(ray,n);
 float shine=pow(max(0.,dot(r,normalize(vec3(-.45,-.65,.62)))),22.);
 vec3 c=mix(vec3(.24,.25,.27),vec3(.86,.85,.81),smoothstep(-.8,.7,-r.y));
 c+=vec3(.30,.24,.15)*shine+.12*pow(1.-abs(dot(n,ray)),3.);
 float stud=length(vec2(abs(p.x)-14.3,p.y));
 c=mix(c,vec3(.21)+.6*smoothstep(-1.,1.,p.y),1.-smoothstep(1.,1.3,stud));
 c+=vec3(.52,.38,.18)*exp(-abs(p.y+4.)*1.3)*(1.-smoothstep(6.,13.,abs(p.x)));
 return c;
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
 vec2 pt=uv*vec2(lamp.y,768.);
 vec2 p=pt-vec2(lamp.x,576.);
 float up=-p.y;
 float grain=(hash(floor(pt*1.6))-.5)*.012+(noise(pt*vec2(.32,1.7))-.5)*.013;
 float radius=length(p);
 float fade=1.-smoothstep(355.,555.,radius);
 vec3 ambient=vec3(room)*tint;
 vec3 color=ambient;
 if(fade>0.){
  // Integrate forward scattering through successive slices above the paper.
  float scatter=0.;
  for(int i=0;i<10;i++){
   float z=(float(i)+.5)*2.2;
   vec3 v=vec3(p.x,up-3.,z-10.);
   float d=length(v);
   float edge=.10+.001*d;
   float cone=smoothstep(.47-edge,.47+edge,dot(v,vec3(-.09,.995,-.035))/max(d,.01));
   scatter+=cone*exp(-d*.0042-z*.038)*.13;
  }
  float beam=1.-smoothstep(-8.-radius*.24,12.+radius*.38,abs(p.x+.16*up)-14.-1.72*up);
  float attenuation=1./(1.+dot(p,p)/42000.);
  float spill=.18*exp(-radius*.008)*smoothstep(-115.,0.,up);
  float flux=(beam*attenuation*.77+scatter*.45+spill)*fade;
  vec3 energy=vec3(.57,.385,.125)*flux*brightness;
  color=sqrt(ambient*ambient+energy);
 }
 color+=grain;
 color*=1.-.3*exp(-abs(p.y-4.)*.52);
 color*=1.-.5*exp(-pow(max(abs(p.x)-15.,0.)/7.,2.)-pow(abs(p.y-5.)/6.,2.));
 if(abs(p.y)<2.15){
  color=vec3(.135,.14,.16)+.43*exp(-pow(abs(p.y+1.12)*2.,2.))+.14*exp(-pow(abs(p.y-1.7)*3.,2.));
 }
 if(abs(p.x)<23.&&abs(p.y)<14.){
  vec3 ray=normalize(vec3(0.,.31,-1.));
  vec3 pos=vec3(p.x,p.y-4.9+lift,16.);
  for(int j=0;j<20;j++){
   float stepSize=shell(pos);
   if(stepSize<.015){color=metal(pos,ray);break;}
   pos+=ray*stepSize;
   if(pos.z< -7.)break;
  }
 }
 float opacity=smoothstep(0.,36.,pt.y)*(1.-smoothstep(725.,768.,pt.y));
 pixel=vec4(color*opacity,opacity);
}`;

export function createLamp(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program, shader);
    gl!.deleteShader(shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
  );
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const size = uniform("size"),
    lamp = uniform("lamp"),
    dark = uniform("dark"),
    lift = uniform("lift");
  return {
    draw(
      x: number,
      width: number,
      scale: number,
      night: boolean,
      kick: number,
    ) {
      const density = Math.min(2, Math.max(1, devicePixelRatio * scale));
      const w = Math.round(width * density),
        h = Math.round(768 * density);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(size, w, h);
      gl.uniform2f(lamp, x, width);
      gl.uniform1f(dark, 0);
      const tint=getComputedStyle(canvas).getPropertyValue('--type-tint').trim().split(',').map(Number);
      gl.uniform3f(uniform('tint'),tint[0]||1,tint[1]||1,tint[2]||1);
      gl.uniform1f(uniform('room'),Number(localStorage.getItem('fc-ambient')??65)/100);
      gl.uniform1f(uniform('brightness'),Number(localStorage.getItem('fc-lamp')??100)/100);
      gl.uniform1f(lift, kick);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

// The manual cycle starts at 03:00 and continues through midnight to 03:00.
const phases = [
 {hour:3,name:'Twilight',tint:[.82,.85,1]},
 {hour:6,name:'First Light',tint:[1,.88,.79]},
 {hour:8,name:'Golden Hour',tint:[1,.84,.65]},
 {hour:12,name:'High Noon',tint:[1,.98,.93]},
 {hour:17,name:'Blue Hour',tint:[.77,.86,1]},
 {hour:20,name:'Eventide',tint:[.78,.80,.96]},
 {hour:24,name:'Midnight',tint:[.68,.78,1]},
 {hour:27,name:'Twilight',tint:[.82,.85,1]},
];
export function daylight(minutes:number){
 const hour=3+Math.max(0,Math.min(1440,minutes))/60;
 let i=0;for(let j=0;j<phases.length;j++)if(phases[j].hour<=hour)i=j;
 const a=phases[i],b=phases[Math.min(i+1,phases.length-1)];
 const t=a===b?0:(hour-a.hour)/(b.hour-a.hour),smooth=t*t*(3-2*t);
 return {name:a.name,tint:a.tint.map((v,j)=>v+(b.tint[j]-v)*smooth)};
}
export function clockMinutes(date:Date){return (date.getHours()*60+date.getMinutes()+date.getSeconds()/60-180+1440)%1440;}

// Daily writing activity uses the writer's local calendar date.
export type Activity=Record<string,number>;
export const dayKey=(date:Date)=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
export const words=(s:string)=>s.match(/\S+/gu)?.length||0;
export function streak(activity:Activity,today=new Date()){
 const d=new Date(today.getFullYear(),today.getMonth(),today.getDate());let count=0;
 if(!activity[dayKey(d)])d.setDate(d.getDate()-1);
 while(activity[dayKey(d)]>0){count++;d.setDate(d.getDate()-1);}
 return count;
}


export function selectionStats(selected:string,full:string){
 const words=(s:string)=>s.normalize('NFKC').replace(/’/g,"'").toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[];
 const needle=words(selected);
 if(!needle.length)return {words:0,uses:0};
 // Prefix lengths let repeated or overlapping phrases match in a single pass.
 const prefix=new Uint32Array(needle.length);
 for(let i=1,j=0;i<needle.length;i++){
  while(j&&needle[i]!==needle[j])j=prefix[j-1];
  if(needle[i]===needle[j])j++;
  prefix[i]=j;
 }
 let uses=0,matched=0;
 for(const word of words(full)){
  while(matched&&word!==needle[matched])matched=prefix[matched-1];
  if(word===needle[matched])matched++;
  if(matched===needle.length){uses++;matched=prefix[matched-1];}
 }
 return {words:needle.length,uses};
}

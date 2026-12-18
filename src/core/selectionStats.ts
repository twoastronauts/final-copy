export function selectionStats(selected:string,full:string){
 const words=(s:string)=>s.normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[];
 const needle=words(selected),haystack=words(full);let uses=0;
 if(needle.length)for(let i=0;i<=haystack.length-needle.length;i++)if(needle.every((word,j)=>word===haystack[i+j]))uses++;
 return {words:needle.length,uses};
}

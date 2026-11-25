const limitBytes=2_000_000;

export async function boundedBody(response:Response,max=limitBytes){
  if(!response.ok||!response.body)throw new Error('Source unavailable');
  const r=response.body.getReader(),parts:Uint8Array[]=[];let size=0;
  try{
    for(;;){const next=await r.read();if(next.done)break;
      size+=next.value.byteLength;if(size>max)throw new Error('Source exceeds size limit');parts.push(next.value);
    }
  }finally{await r.cancel().catch(()=>{});}
  const out=new Uint8Array(size);let offset=0;
  for(const part of parts){out.set(part,offset);offset+=part.length;}
  return new TextDecoder('utf-8',{fatal:true}).decode(out);
}

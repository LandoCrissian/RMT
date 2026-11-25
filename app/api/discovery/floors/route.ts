import {runtime} from '@/lib/server/runtime';
import {readDirectoryFloors} from '@/lib/server/directory-floors';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'no-store'};
 try{return Response.json({source:'OpenSea',quotes:await readDirectoryFloors(runtime().BUCKET)},{headers});}
 catch{return Response.json({source:'OpenSea',quotes:{}},{headers});}
}

import {forwardUrologicsJson} from "@/lib/urologics-api";
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {
  return forwardUrologicsJson(req,"/api/app/videos/"+encodeURIComponent((await params).id)+"/progress");
}

import { NextRequest, NextResponse } from "next/server";
import { getAuthHeader, forwardUrologicsJson } from "@/lib/urologics-api";

async function handle(req:NextRequest, {params}:{params:Promise<{parts:string[]}>}) {
  const {parts} = await params;
  const [kind,id,action] = parts;
  if (parts.some(p=>!p || p==="." || p===".." || /[\\/]/.test(p))) return new NextResponse(null,{status:400});
  const valid = req.method==="GET" ?
    (kind==="video-course" && parts.length===2) || (kind==="quizzes" && parts.length<=2)
    : kind==="quizzes" && parts.length===3 && action==="attempts";
  if (!valid) return new NextResponse(null,{status:404});
  if (kind==="quizzes" && !getAuthHeader(req)) return NextResponse.json({error:"Sign in first"},{status:401});
  const path = "/api/app/"+kind+(id?"/"+encodeURIComponent(id):"")+(action?"/attempts":"");
  return forwardUrologicsJson(req,path);
}
export {handle as GET,handle as POST};

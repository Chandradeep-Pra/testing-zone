import { NextRequest, NextResponse } from "next/server";
import { getAuthHeader, forwardUrologicsJson } from "@/lib/urologics-api";

async function handle(req:NextRequest, {params}:{params:Promise<{parts:string[]}>}) {
  const {parts} = await params;
  const [kind,id,action] = parts;
  if (parts.some(p=>!p || p==="." || p===".." || /[\\/]/.test(p))) return new NextResponse(null,{status:400});
  if (kind==="me" && parts.length===2 && (id==="bookmarks" || id==="live-classes") && req.method==="GET" ||
      kind==="bookmarks" && (parts.length===1 && req.method==="POST" || parts.length===2 && req.method==="DELETE") ||
      kind==="mocks" && parts.length===2 && req.method==="GET") {
    if (!getAuthHeader(req)) return NextResponse.json({error:"Sign in first"},{status:401});
    return forwardUrologicsJson(req,"/api/app/"+parts.map(encodeURIComponent).join("/"));
  }
  if (req.method==="DELETE") return new NextResponse(null,{status:404});
  const valid = req.method==="GET" ?
    (kind==="lesson-score" && parts.length===1) || (kind==="video-course" && parts.length===2) || (kind==="quizzes" && parts.length<=2)
    : kind==="quizzes" && parts.length===3 && action==="attempts";
  if (!valid) return new NextResponse(null,{status:404});
  if (kind!=="video-course" && !getAuthHeader(req)) return NextResponse.json({error:"Sign in first"},{status:401});
  const path = "/api/app/"+kind+(id?"/"+encodeURIComponent(id):"")+(action?"/attempts":"");
  return forwardUrologicsJson(req,path);
}
export {handle as GET,handle as POST,handle as DELETE};

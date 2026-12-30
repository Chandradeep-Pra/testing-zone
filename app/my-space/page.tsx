"use client";

import {useState} from "react";
import Link from "next/link";
import {useQuery} from "@tanstack/react-query";
import {CalendarDays, CircleHelp, ClipboardList, PlayCircle, Sparkles} from "lucide-react";
import {useAuth} from "@/components/auth/AuthProvider";
import UrologicsHeader from "@/components/brand/UrologicsHeader";
import {base,labels,SaveItem,useSaved,type Saved} from "@/components/SavedItems";
import {accountQueryKey,readUrologicsJson} from "@/lib/client/urologicsQuery";
import type {VideoLibraryResponse} from "@/components/courses/types";
import {courseSlug} from "@/lib/course-navigation";

type Session={id:string;courseId:string;batchName:string;name:string;startsAt:string;endsAt:string;zoomUrl?:string};
type Question={id?:string;question_number?:number;question?:string;questionText?:string;options?:string[];correctAnswer?:number;correct_answer?:string;image?:string;questionImage?:string;solution?:{explanation?:string}[]};
const icons={video:PlayCircle,"quiz-question":CircleHelp,"mock-question":ClipboardList,"viva-case":Sparkles};
const subtle="text-sm text-[var(--text-secondary)]";
const accent="text-sm font-semibold text-[var(--accent-strong)]";
const clock=(date:Date)=>date.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});

function useResource<T>(path:string,enabled=true,interval?:number){
  const {user,loading}=useAuth();
  return useQuery({queryKey:accountQueryKey(user?.uid,path),enabled:enabled && !!user && !loading,
    queryFn:({signal})=>readUrologicsJson<T>(path,user,signal),refetchInterval:interval,refetchOnMount:"always"});
}

function Schedule(){
  const [all,setAll]=useState(false);
  const query=useResource<{classes:Session[]}>(base+"me/live-classes",true,60000);
  const now=new Date();
  const rows=query.data?.classes.filter(c=>Date.parse(c.endsAt)>now.getTime()) ?? [];
  if(query.isError) return <button className={accent} onClick={()=>void query.refetch()}>Retry schedule</button>;
  if(query.isPending) return <div aria-label="Loading classes" role="status" className="h-24 animate-pulse rounded-3xl bg-[var(--accent-soft)]"/>;
  if(!rows.length) return null;
  return <section className="rounded-3xl border border-[var(--border)] bg-[var(--accent-soft)] px-4 pt-4 sm:px-6">
    <div className="flex items-center gap-2 pb-3">
      <CalendarDays size={19}/><h2 className="font-semibold">Upcoming Classes</h2>
      {rows.length>2 && <button className={"ml-auto "+accent} aria-expanded={all} onClick={()=>setAll(!all)}>{all?"Show less":"View all"}</button>}
    </div>
    {(all?rows:rows.slice(0,2)).map(c=>{
      const start=new Date(c.startsAt),end=new Date(c.endsAt);
      const live=start<=now, today=start.toDateString()===now.toDateString();
      const join=(live || today) && c.zoomUrl?.startsWith("https://");
      return <div key={c.courseId+":"+c.id} className="flex items-center gap-3 border-t border-[var(--border)] py-4 sm:gap-5">
        <div className="w-16 shrink-0 rounded-2xl bg-[var(--surface)] py-2 text-center text-xs">
          <div className={accent}>{live?"Live":today?"Today":start.toLocaleDateString(undefined,{weekday:"short"})}</div>
          {start.toLocaleDateString(undefined,{month:"short",day:"numeric"})}
        </div>
        <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
          <div className="min-w-0 flex-1"><h3 className="font-semibold">{c.name}</h3><p className={subtle}>{c.batchName}</p></div>
          <time className={subtle}>{clock(start)} &ndash; {clock(end)}</time>
        </div>
        {join ? <a href={c.zoomUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-text)]">Join now</a>
          : <button disabled className="rounded-full bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold opacity-50">Join now</button>}
      </div>;
    })}
  </section>;
}

function Revision({item}:{item:Saved}){
  const mock=item.type==="mock-question";
  const path=base+(mock?"mocks/":"quizzes/")+encodeURIComponent(item.parentId || "");
  const query=useResource<{mock?:{questions:Question[]};quiz?:{questions:Question[]}}>(path,!!item.parentId);
  const rows=(query.data?.mock ?? query.data?.quiz)?.questions ?? [];
  const q=rows.find(x=>x.id===item.targetId) ?? rows.find((x,i)=>item.parentId+"-"+(x.question_number ?? i+1)===item.targetId);
  if(query.isError) return <button className={accent} onClick={()=>void query.refetch()}>Retry question</button>;
  if(!q) return <p className={subtle}>{item.parentId && query.isPending?"Loading…":"Question unavailable"}</p>;
  const image=q.image || q.questionImage;
  return <div className="space-y-2 border-t border-[var(--border)] py-4">
    <p>{q.question || q.questionText}</p>
    {image && <img src={image} alt="Question" className="max-h-64 rounded-xl"/>}
    {q.options?.map((option,i)=>{
      const letter=String.fromCharCode(65+i);
      const correct=mock?q.correctAnswer===i:q.correct_answer===letter;
      return <p key={i} className={correct?accent:subtle}>{letter}. {option}{correct?" ✓":""}</p>;
    })}
    {q.solution?.map((s,i)=><p key={i} className={subtle}>{s.explanation}</p>)}
  </div>;
}

function Content(){
  const [filter,setFilter]=useState("All");
  const [open,setOpen]=useState("");
  const saved=useSaved();
  const items=(saved.data?.items ?? []).filter(i=>Object.hasOwn(labels,i.type) && (filter==="All" || i.type===filter));
  const library=useResource<VideoLibraryResponse>("/api/urologics/videos/library",items.some(i=>i.type==="video"));
  return <>
    <div className="flex gap-2 overflow-x-auto" aria-label="Bookmark filters">
      {Object.entries({All:"All",...labels}).map(([key,label])=><button key={key} aria-pressed={filter===key}
        onClick={()=>setFilter(key)} className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--accent-text)]">{label}</button>)}
    </div>
    <Schedule/>
    {saved.isError?<button className={accent} onClick={()=>void saved.refetch()}>Retry bookmarks</button>:saved.isPending?<p role="status">Loading…</p>:!items.length?<p className={subtle}>No bookmarks</p>:null}
    <div className="space-y-3">
      {items.map(item=>{
        const Icon=icons[item.type];
        const section=item.type==="video"?library.data?.sections?.find(s=>s.videos.some(v=>v.id===item.targetId)):undefined;
        const id=encodeURIComponent(item.targetId);
        const href=section?"/courses/"+encodeURIComponent(courseSlug(section))+"?lesson="+id:item.type==="viva-case"?"/ai-viva/session/"+id+"?mode=calm":null;
        const summary=<><span className="line-clamp-2 font-semibold">{item.title || labels[item.type]}</span><span className={subtle}>{labels[item.type]}</span></>;
        return <article key={item.id} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4">
          <div className="flex items-center gap-4 py-4">
            <span className="rounded-2xl bg-[var(--accent-soft)] p-3 text-[var(--accent-strong)]"><Icon size={21}/></span>
            {href?<Link href={href} className="min-w-0 flex-1">{summary}</Link>:item.type==="video"?
              <div className="min-w-0 flex-1">{summary}{!library.isPending && <span className={subtle}> · Unavailable</span>}</div>:
              <button className="min-w-0 flex-1 text-left" aria-expanded={open===item.id} onClick={()=>setOpen(open===item.id?"":item.id)}>{summary}</button>}
            <SaveItem {...item}/>
          </div>
          {open===item.id && <Revision item={item}/>}
        </article>;
      })}
    </div>
  </>;
}

export default function MySpace(){
  const {user,loading}=useAuth();
  return <main className="urologics-shell min-h-screen text-[var(--text-primary)]">
    <div className="mobile-native-page mx-auto w-full max-w-[1480px] md:p-3">
      <UrologicsHeader current="My Space" product="My Space" tag=""/>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-7">
        <h1 className="text-3xl font-semibold tracking-tight">My Space</h1>
        {loading?null:user?<Content key={user.uid}/>:<Link href="/login" className={accent}>Sign in</Link>}
      </div>
    </div>
  </main>;
}

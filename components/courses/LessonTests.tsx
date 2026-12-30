"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardList } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { accountQueryKey, readUrologicsJson } from "@/lib/client/urologicsQuery";
import { lessonTests, type Quiz } from "@/lib/learning";
import type { Mock } from "@/data/sample-mocks";

type Lesson = {course?:{title:string;description:string;banner:string;included:{text:string}[];plan?:{id:string;name:string}};tests?:string[]};
export function useLessonCourse(id:string, lockedSection?:string) {
  const {user,loading}=useAuth();
  const path="/api/urologics/learning/video-course/"+encodeURIComponent(id);
  return useQuery<Lesson>({queryKey:[...accountQueryKey(user?.uid,path),lockedSection],
    staleTime:lockedSection?300000:0,
    placeholderData:(previous,query)=>lockedSection && query && query.queryKey[1]===(user?.uid || "guest") && query.queryKey[3]===lockedSection ? previous : undefined,
    enabled:!loading && !!id,
    queryFn:({signal})=>readUrologicsJson<Lesson>(path,user,signal)});
}

export default function LessonTests({videoId,children}:{videoId:string;children:ReactNode}) {
  const {user}=useAuth();
  const [tab,setTab]=useState<string>();
  const lesson=useLessonCourse(videoId);
  const keys=lesson.data?.tests ?? [];
  const catalog=useQuery({
    queryKey:accountQueryKey(user?.uid,"lesson-assessments"),
    enabled:!!user && !!keys.length,
    refetchOnMount:"always",
    queryFn:async({signal})=>{
      const [events,questions]=await Promise.all([
        readUrologicsJson<{mocks:Mock[]}>("/api/mocks",user,signal),
        readUrologicsJson<{quizzes:Quiz[]}>("/api/urologics/learning/quizzes",user,signal),
      ]);
      return {events:events.mocks,questions:questions.quizzes};
    },
  });
  const rows=catalog.data?lessonTests(keys,catalog.data.events,catalog.data.questions):[];
  const active=tab ?? (lesson.data && !keys.length?"Certificates":"Tests");
  return <>
    <div className="flex gap-3 border-b border-[var(--border)]">
      {["Tests","Certificates"].map(t=><button key={t} type="button" aria-pressed={active===t}
        className="min-h-11 border-b-2 border-transparent px-3 text-sm font-semibold text-[var(--text-secondary)] aria-pressed:border-[var(--accent)] aria-pressed:text-[var(--accent-strong)]"
        onClick={()=>setTab(t)}>{t}</button>)}
    </div>
    {active==="Certificates"?children:
      lesson.isError || (keys.length>0 && catalog.isError) ? <button className="my-5 underline" onClick={()=>void (lesson.isError?lesson:catalog).refetch()}>Retry tests</button> :
      lesson.isPending || (keys.length>0 && catalog.isPending) ? <p role="status" className="py-5">Loading tests…</p> :
      !rows.length ? <p className="py-5 text-sm text-[var(--text-secondary)]">No tests available for this lesson.</p> :
      rows.map(test=><TestCard key={(test.standalone?"q":"m")+test.id} test={test}/>)}
  </>;
}

function TestCard({test}:{test:Mock}) {
  const {user}=useAuth();
  const id=encodeURIComponent(test.id);
  const path="/api/urologics/learning/lesson-score?kind="+(test.standalone?"quiz":"mock")+"&id="+id;
  const {data}=useQuery({
    queryKey:accountQueryKey(user?.uid,path),
    enabled:!!user,
    refetchOnMount:"always",
    queryFn:({signal})=>readUrologicsJson<{score:number|null;total:number|null}>(path,user,signal),
  });
  const score=data?.score ?? test.userAttempt?.marks ?? test.userAttempt?.score;
  const total=data?.total ?? test.questionCount;
  const attempted=test.hasAttempted || score!=null;
  const start=test.standalone?"/mocks/practice/"+id:"/mocks/"+id+"/rules";
  return <div className="my-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
    <Link href={attempted && !test.standalone?"/mocks/"+id+"/result":start}
      className="flex min-w-0 flex-1 basis-48 items-center gap-3">
      <span className="rounded-xl bg-[var(--accent-soft)] p-3 text-[var(--accent-strong)]"><ClipboardList size={22}/></span>
      <div className="min-w-0 flex-1"><h3 className="font-semibold">{test.title}</h3>
        <div className="mt-1 flex flex-wrap gap-x-3 text-sm text-[var(--text-secondary)]">
          {score!=null && <span className="font-medium text-[var(--accent-strong)]">Last score {score}{test.standalone?"%":total?"/"+total:""}</span>}
          {attempted && !test.standalone ? <span>Review answers</span> : !attempted && <span>{test.access?.mode==="preview"?"Preview":"Chapter test"}</span>}
          {test.durationMinutes && <span>{test.durationMinutes} min</span>}
        </div>
      </div>
      {!attempted && <ArrowRight size={18}/>}
    </Link>
    {attempted && <Link href={start} aria-label={"Reattempt "+test.title}
      className="ml-auto rounded-full bg-[var(--accent-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-strong)] hover:underline">Reattempt</Link>}
  </div>;
}

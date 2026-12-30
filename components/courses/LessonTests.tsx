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
export function useLessonCourse(id:string) {
  const {user,loading}=useAuth();
  const path="/api/urologics/learning/video-course/"+encodeURIComponent(id);
  return useQuery({queryKey:accountQueryKey(user?.uid,path),enabled:!loading && !!id,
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
      rows.map(test=><Link key={(test.standalone?"q":"m")+test.id}
        href={test.standalone?"/mocks/practice/"+encodeURIComponent(test.id):"/mocks/"+encodeURIComponent(test.id)+(test.hasAttempted?"/result":"/rules")}
        className="my-4 flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
        <span className="rounded-xl bg-[var(--accent-soft)] p-3 text-[var(--accent-strong)]"><ClipboardList size={22}/></span>
        <div className="flex-1"><h3 className="font-semibold">{test.title}</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{test.hasAttempted?"Review answers":test.access?.mode==="preview"?"Preview":"Chapter test"} · {test.durationMinutes} min</p></div>
        <ArrowRight size={18}/>
      </Link>)}
  </>;
}

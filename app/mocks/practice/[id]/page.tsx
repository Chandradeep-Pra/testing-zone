"use client";
import { SaveItem } from "@/components/SavedItems";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthProvider";
import { accountQueryKey, readUrologicsJson } from "@/lib/client/urologicsQuery";
import { appPath } from "@/lib/app-path";
import { getStoredAuth, refreshStoredAuth, type UrologicsUser } from "@/lib/urologics-auth";

type Question = {id?:string;question:string;options:string[];correct_answer:string;image?:string;solution?:{explanation?:string;image?:string}[]};
type Quiz = {title:string;durationMinutes:number;questions:Question[]};
const action="min-h-11 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-text)] disabled:opacity-50";
const secondary="min-h-11 text-sm font-semibold text-[var(--accent-strong)]";

export default function Practice() {
  const {id}=useParams<{id:string}>();
  const {user,loading}=useAuth();
  const path="/api/urologics/learning/quizzes/"+encodeURIComponent(id);
  const query=useQuery({queryKey:accountQueryKey(user?.uid,path),enabled:!!user && !loading,
    queryFn:({signal})=>readUrologicsJson<{quiz:Quiz}>(path,user,signal),gcTime:0,refetchOnWindowFocus:false,refetchOnReconnect:false});
  const router=useRouter();
  return <main className="urologics-shell min-h-screen p-5 text-[var(--text-primary)]">
    <div className="mx-auto max-w-3xl space-y-4">
      <button className={secondary} onClick={()=>router.back()}>← Back</button>
      {loading ? "Loading…" : !user ? "Sign in to start." : query.isPending ? "Loading test…" :
        query.isError ? <button className={action} onClick={()=>void query.refetch()}>Retry test</button> :
        !query.data.quiz.questions.length ? "No questions available." :
        <Attempt id={id} key={user.uid+id} quiz={query.data.quiz} path={path} user={user}/>}
    </div>
  </main>;
}

function Attempt({id,quiz,path,user}:{id:string;quiz:Quiz;path:string;user:UrologicsUser}) {
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState<Record<number,string>>({});
  const [state,setState]=useState<"active"|"saving"|"failed"|"review">("active");
  const [started]=useState(()=>Date.now());
  const seconds=Math.max(1,Number(quiz.durationMinutes)||60)*60;
  const [left,setLeft]=useState(seconds);
  const busy=useRef(false);
  const questions=quiz.questions;
  const current=questions[index];
  const correctCount=questions.filter((q,i)=>!!answers[i] && answers[i]===q.correct_answer).length;
  const score=Math.round(100*correctCount/questions.length);
  const review=state==="review";

  async function finish(){
    if(busy.current || review) return;
    busy.current=true;setState("saving");
    try {
      let account=getStoredAuth();
      if(!account || account.uid!==user.uid) throw Error();
      if(account.expiresAt<=Date.now()+60000) account=await refreshStoredAuth(account);
      const res=await fetch(appPath(path+"/attempts"),{method:"POST",
        headers:{Authorization:"Bearer "+account.idToken,"Content-Type":"application/json"},
        body:JSON.stringify({correctCount,score,totalQuestions:questions.length,timeTakenSeconds:seconds-left})});
      if(!res.ok) throw Error();
      setState("review");setIndex(0);
    } catch {setState("failed");} finally {busy.current=false;}
  }
  useEffect(()=>{
    if(state!=="active") return;
    const timer=setInterval(()=>setLeft(Math.max(0,seconds-Math.floor((Date.now()-started)/1000))),1000);
    return ()=>clearInterval(timer);
  },[seconds,started,state]);
  useEffect(()=>{if(!left && state==="active") void finish();},[left,state,finish]);
  return <section className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8">
    <h1 className="text-xl font-semibold">{quiz.title}</h1>
    <div className="flex justify-between font-semibold text-[var(--accent-strong)]">
      <span>Question {index+1} of {questions.length}</span>
      <span>{review ? score+"% · "+correctCount+"/"+questions.length : Math.floor(left/60)+":"+String(left%60).padStart(2,"0")}</span>
    </div>
    <p className="whitespace-pre-line">{current.question}</p>
                  <SaveItem type="quiz-question" targetId={current.id || id+"-"+(index+1)} parentId={id} title={current.question} />
    {current.image && <img alt="Question illustration" className="max-h-80" src={current.image}/>}
    <div className="grid gap-3">{current.options.map((option,i)=>{
      const label=String.fromCharCode(65+i);
      const selected=answers[index]===label;
      return <button key={i} aria-pressed={selected} disabled={state!=="active"} onClick={()=>setAnswers({...answers,[index]:label})}
        className="rounded-xl border border-[var(--border)] p-4 text-left aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)]">
        {label}. {option}{review && current.correct_answer===label && <strong> · Correct</strong>}{review && selected && " · Your answer"}
      </button>;
    })}</div>
    {review && current.solution?.map((s,i)=><div key={i} className="whitespace-pre-line">{s.explanation}{s.image && <img src={s.image} alt="Explanation" className="max-h-80"/>}</div>)}
    {state==="failed" && <p role="alert">Couldn’t save your attempt.</p>}
    <div className="flex items-center justify-between">
      <button disabled={!index} className={secondary+" disabled:opacity-40"} onClick={()=>setIndex(index-1)}>Previous</button>
      {state==="failed" || state==="saving" ? <button disabled={state==="saving"} className={action} onClick={finish}>{state==="failed"?"Retry":"Saving…"}</button> :
        index+1<questions.length ? <button className={action} onClick={()=>setIndex(index+1)}>Next</button> :
        !review && <button className={action} onClick={finish}>Submit test</button>}
    </div>
  </section>;
}

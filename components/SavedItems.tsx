"use client";

import {Bookmark} from "lucide-react";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import toast from "react-hot-toast";
import {useAuth} from "@/components/auth/AuthProvider";
import {accountQueryKey,readUrologicsJson} from "@/lib/client/urologicsQuery";
import {appPath} from "@/lib/app-path";
import {getStoredAuth,refreshStoredAuth} from "@/lib/urologics-auth";

export const labels = {video:"Video","quiz-question":"Quiz Question","mock-question":"Mock Question","viva-case":"AI Viva"};
export type Saved = {id:string;type:keyof typeof labels;targetId:string;parentId?:string;title:string};
export const base="/api/urologics/learning/";
const path=base+"me/bookmarks";

export function useSaved(){
  const {user,loading}=useAuth();
  return useQuery({queryKey:accountQueryKey(user?.uid,path),enabled:!!user && !loading,
    staleTime:30000,queryFn:({signal})=>readUrologicsJson<{items:Saved[]}>(path,user,signal)});
}

export function SaveItem({type,targetId,title,parentId}:Omit<Saved,"id">){
  const {user}=useAuth();
  const items=useSaved();
  const client=useQueryClient();
  const saved=items.data?.items.find(i=>i.type===type && i.targetId===targetId);
  const change=useMutation({
    mutationFn:async()=>{
      if(!user) throw Error();
      const stored=getStoredAuth();
      let account=stored?.uid===user.uid?stored:user;
      if(account.expiresAt<=Date.now()+60000) account=await refreshStoredAuth(account);
      const send=()=>fetch(appPath(base+"bookmarks"+(saved?"/"+encodeURIComponent(saved.id):"")),{
        method:saved?"DELETE":"POST",
        headers:{Authorization:"Bearer "+account.idToken,"Content-Type":"application/json"},
        body:saved?undefined:JSON.stringify({type,targetId,title,parentId}),
      });
      let res=await send();
      if(res.status===401){account=await refreshStoredAuth(account);res=await send()}
      if(!res.ok) throw Error();
    },
    onSuccess:()=>client.invalidateQueries({queryKey:accountQueryKey(user?.uid,path)}),
    onError:()=>toast.error("Could not update bookmark"),
  });
  if(!user) return null;
  return <button type="button" disabled={items.isPending || change.isPending}
    aria-label={(saved?"Remove bookmark: ":"Bookmark: ")+(title || labels[type])} aria-pressed={!!saved}
    onKeyDown={e=>e.stopPropagation()}
    onClick={e=>{e.stopPropagation();if(items.isError) void items.refetch();else change.mutate()}}
    className="inline-grid size-10 shrink-0 place-items-center rounded-full text-[var(--accent-strong)] hover:bg-[var(--accent-soft)] disabled:opacity-50">
    <Bookmark size={18} fill={saved?"currentColor":"none"}/>
  </button>;
}

"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthProvider";
import { accountQueryKey, readUrologicsJson } from "@/lib/client/urologicsQuery";
import { writeStudentJson } from "@/lib/client/writeStudentJson";
import { Award as AwardIcon, LockKeyhole } from "lucide-react";
const path = "/api/urologics/me/certificates";
type Award = {id:string; kind:"course"|"mock"; sourceId:string; title:string; issuedAt:string; rank:number|null; delivery:string};
type Course = {courseId:string; title:string; lastVideoId:string|null; remaining:number; eligible:boolean; endsAt:string|null};
type Records = {certificates:Award[]; courses:Course[]};
function reason(course: Course) {
  if (!course.lastVideoId) return "No course videos are available.";
  if (course.remaining) return `${course.remaining} video${course.remaining === 1 ? "" : "s"} remaining`;
  return course.endsAt ? "Available when access ends on " + new Date(course.endsAt).toLocaleDateString() + " or all videos are completed." : "Complete all course videos to receive your certificate.";
}
export default function Certificates({videoId, courseVideoIds, completedLessons = 0, totalLessons = 0, progressUnavailable = false}:{videoId?:string; courseVideoIds?:string[]; completedLessons?:number; totalLessons?:number; progressUnavailable?:boolean}) {
  const {user} = useAuth();
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const query = useQuery({queryKey:accountQueryKey(user?.uid,path), enabled:!!user?.email,
    queryFn:({signal}) => readUrologicsJson<Records>(path,user,signal)});
  if (!user?.email && !courseVideoIds) return null;
  const scoped = !!courseVideoIds || !!videoId;
  const courses = (query.data?.courses ?? []).filter(c => courseVideoIds ? !!c.lastVideoId && courseVideoIds.includes(c.lastVideoId) : !videoId || c.lastVideoId === videoId);
  const awards = (query.data?.certificates ?? []).filter(a => !scoped || (a.kind === "course" && courses.some(c => c.courseId === a.sourceId)));
  const claims = courses.filter(c => !awards.some(a => a.kind === "course" && a.sourceId === c.courseId));
  if (videoId && !courseVideoIds && !awards.length && !claims.length) return null;
  async function act(body: {courseId:string} | {action:"retry-email";id:string} | {download:string}) {
    setBusy(true); setNotice("");
    try {
      if ("download" in body) {
        const data = await readUrologicsJson<{url:string}>(path+"?download="+encodeURIComponent(body.download),user);
        window.location.assign(data.url);
      } else {
        const {certificate} = await writeStudentJson<{certificate:Award}>(path,body,user!);
        setNotice(certificate.delivery === "sent" ? "Certificate saved and emailed." : "Certificate saved. You can retry email delivery here.");
        await query.refetch();
      }
    } catch(e) { setNotice(e instanceof Error ? e.message : "Please try again."); }
    finally {setBusy(false);}
  }
  const button = "rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-[var(--surface)] disabled:bg-[var(--surface-muted)] disabled:text-[var(--text-secondary)]";
  return <section className="my-4 space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-5">
    <h2 className="text-xl font-semibold">{videoId ? "Course certificate" : "Certificates"}</h2>
    {courseVideoIds && <div className="flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 sm:flex-row sm:items-center sm:gap-5">
      <AwardIcon size={48} aria-hidden="true" className="shrink-0 text-[var(--accent-strong)]" />
      <div className="min-w-0 flex-1"><h3 className="text-lg font-semibold">{awards.length ? "Your certificate is ready" : claims.some(c => c.eligible) ? "You’ve earned your certificate" : "Complete the course to earn a certificate"}</h3>
        <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">{!user ? "Sign in to save your progress and view certificate eligibility." : awards.length ? "Download your certificate of completion below." : "Your certificate is issued automatically when all course videos are completed or your enrollment period ends."}</p>
        <div className="mt-4 flex justify-between gap-3 text-xs text-[var(--text-secondary)]"><span>Lessons completed in this folder</span><span>{progressUnavailable ? "—" : completedLessons} of {totalLessons}</span></div>
        <progress aria-label="Certificate lesson completion" max={totalLessons || 1} value={completedLessons} className="course-progress mt-2 h-2 w-full" />
      </div>
      {!awards.length && !claims.some(c => c.eligible) && <span className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] sm:self-center"><LockKeyhole size={14} />Locked</span>}
    </div>}
    {user && query.isPending && <p>Loading certificates…</p>}
    {query.isError && <button onClick={() => void query.refetch()}>Couldn’t load certificates. Retry</button>}
    {query.isSuccess && !awards.length && !claims.length && <p className="text-sm text-[var(--text-secondary)]">{courseVideoIds ? "Your enrolled course may include other folders. View all certificate requirements in your profile." : "Your issued certificates will appear here."}</p>}
    {awards.map(a => <div key={a.id}><h3 className="font-semibold">{a.title}</h3>
      <p>{a.rank ? "Top Performer · Rank "+a.rank : "Certificate of Completion"}</p>
      <button className={button} disabled={busy} onClick={() => void act({download:a.id})}>Download PDF</button>
      {a.delivery !== "sent" && <button className="ml-3 underline" disabled={busy} onClick={() => void act({action:"retry-email",id:a.id})}>Retry email</button>}
    </div>)}
    {claims.map(c => <div key={c.courseId}><h3 className="font-semibold">{c.title}</h3>
      <button className={button} disabled={busy || !c.eligible} onClick={() => void act({courseId:c.courseId})}>Issue certificate now</button>
      {!c.eligible && <p className="mt-1 text-sm">{reason(c)}</p>}
    </div>)}
    {notice && <p role="status">{notice}</p>}
  </section>;
}

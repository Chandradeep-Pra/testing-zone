"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2, LockKeyhole } from "lucide-react";
import type { VideoItem } from "./types";
import { useLessonCourse } from "./LessonTests";

export default function LockedVideoAccessPanel({video}:{video:VideoItem}) {
  const query = useLessonCourse(video.id,video.sectionId);
  const course = query.data?.course;
  const plan = course?.plan;
  if (query.isPending) return <div role="status" aria-label="Loading course" className="h-72 animate-pulse rounded-3xl bg-[var(--surface-muted)]"/>;
  const image = ["kidneys","surgery","study"].includes(course?.banner || "") ? course?.banner : "kidneys";
  return <section className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
    <div className="flex min-h-44 flex-col justify-center rounded-2xl bg-[#051824] bg-cover bg-center p-6 text-white sm:min-h-56"
      style={{backgroundImage:"linear-gradient(90deg,#031520 0%,transparent 78%),url(https://urologics.co.uk/course-banners/"+image+".webp)"}}>
      <LockKeyhole aria-hidden size={19} className="mb-3 text-teal-300"/>
      <h2 className="max-w-[65%] break-words text-xl font-bold sm:text-3xl">{course?.title || video.title}</h2>
    </div>
    {course?.description?.trim() && !/^Imported from Google Drive\b/i.test(course.description.trim()) && <div><h3 className="mb-2 text-lg font-semibold">About the course</h3>
      <p className="whitespace-pre-line text-sm leading-7 text-[var(--text-secondary)]">{course.description}</p></div>}
    {!!course?.included?.length && <div><h3 className="mb-3 text-lg font-semibold">What’s included</h3>
      <ul className="grid gap-3 sm:grid-cols-2">{course.included.map(({text},i)=><li key={i} className="flex items-center gap-2 text-sm">
        <CheckCircle2 size={17} className="shrink-0 text-[var(--accent-strong)]"/>{text}</li>)}</ul></div>}
    {query.isError && <button className="text-sm underline" onClick={()=>void query.refetch()}>Retry course details</button>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
      <h3 className="font-semibold">{plan?.name || "Get this course"}</h3>
      <div className="flex items-center gap-4 text-sm font-semibold">
        <Link href="/plans" className="text-[var(--accent-strong)]">See all plans</Link>
        {plan && <Link href={"/plans?coursePlan="+encodeURIComponent(plan.id)} className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-[var(--accent-text)]">View plan <ArrowRight size={16}/></Link>}
      </div>
    </div>
  </section>;
}

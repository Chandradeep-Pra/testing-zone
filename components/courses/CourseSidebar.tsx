"use client";
import { useState } from "react";
import { FileText, LockKeyhole, Search, Video } from "lucide-react";
import type { VideoItem, VideoSection } from "./types";
import { isUnlocked } from "./videoUtils";
import { lessonPercent, type LessonProgress } from "./courseProgress";
import ProgressRing from "./ProgressRing";

type Props = {
  section: VideoSection; progress: Map<string, LessonProgress>;
  progressLoading?: boolean; progressError?: boolean; onRetryProgress?: () => void;
  selectedVideoId?: string; playingId?: string | null; onVideoClick: (video: VideoItem) => void;
};
export default function CourseSidebar({ section, progress, progressLoading, progressError, onRetryProgress, selectedVideoId, playingId, onVideoClick }: Props) {
  const [query, setQuery] = useState("");
  const completed = section.videos.filter(video => progress.get(video.id)?.completed).length;
  const percentage = section.videos.length ? Math.floor(section.videos.reduce((sum, video) => sum + lessonPercent(progress.get(video.id)), 0) / section.videos.length) : 0;
  const videos = section.videos.filter(video => video.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="flex h-full min-h-0 flex-col text-[var(--text-primary)]">
    <div className="shrink-0 border-b border-[var(--border)] px-5 pb-5 pt-4">
      <div className="flex items-baseline gap-2"><span className="text-3xl font-bold tracking-tight tabular-nums">{progressLoading || progressError ? "--" : `${percentage}%`}</span><span className="text-sm text-[var(--text-secondary)]">complete</span></div>
      <progress aria-label="Course completion" value={percentage} max={100} className="course-progress mt-3 h-2 w-full" />
      {progressLoading && <p className="mt-2 text-xs text-[var(--text-secondary)]">Loading your progress...</p>}
      {progressError && <button onClick={onRetryProgress} className="mt-2 text-left text-xs underline">Progress unavailable. Retry</button>}
      <label className="relative mt-4 block"><Search size={16} aria-hidden="true" className="absolute left-3 top-3 text-[var(--text-secondary)]" /><input type="search" aria-label="Search lessons in this course" placeholder="Search lessons" value={query} onChange={event => setQuery(event.target.value)} className="urologics-input h-10 pl-9 text-sm" /></label>
    </div>
    <div className="shrink-0 border-b border-[var(--border)] px-5 py-4"><h2 className="text-sm font-semibold">{section.title}</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">{progressLoading || progressError ? `${section.videos.length} lessons` : `${completed} of ${section.videos.length} complete`}</p></div>
    <nav aria-label="Course lessons" className="urologics-thin-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {videos.map(video => {
        const selected = video.id === selectedVideoId;
        const status = progress.get(video.id);
        return <button key={video.id} type="button" onClick={() => onVideoClick(video)} aria-current={selected ? "true" : undefined} className={`flex w-full items-start gap-3 border-b border-l-[3px] border-b-[var(--border)] px-4 py-4 text-left transition-colors ${selected ? "border-l-[var(--accent)] bg-[var(--accent-soft)]" : "border-l-transparent hover:bg-[var(--surface-muted)]"}`}>
          <ProgressRing progress={status} selected={selected} />
          <span className="min-w-0 flex-1"><span className={`block text-sm leading-5 ${selected ? "font-semibold" : "font-medium"}`}>{video.title}</span><span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">{!isUnlocked(video) ? <LockKeyhole size={13} aria-hidden="true" /> : <Video size={13} aria-hidden="true" />}{playingId === video.id ? "Opening..." : !isUnlocked(video) ? "Locked lesson" : status?.completed ? "Completed" : lessonPercent(status) > 0 ? `${Math.round(lessonPercent(status))}% watched` : "Not started"}{isUnlocked(video) && !!video.testCount && (
            <span className="ml-1 inline-flex items-center gap-1 whitespace-nowrap">
              <FileText size={13} aria-hidden="true" />{video.testCount} {video.testCount===1?"test":"tests"}
            </span>
          )}{selected && playingId !== video.id && <span className="ml-auto text-[var(--accent-strong)]">Selected</span>}</span></span>
        </button>;
      })}
      {!videos.length && <p className="p-5 text-sm text-[var(--text-secondary)]">{query ? "No lessons match your search." : "No lessons in this course yet."}</p>}
    </nav>
  </div>;
}

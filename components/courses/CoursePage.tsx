"use client";
import { SaveItem } from "@/components/SavedItems";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, ListVideo, Video } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import UrologicsHeader from "@/components/brand/UrologicsHeader";
import Certificates from "@/components/profile/Certificates";
import { accountQueryKey, readUrologicsJson } from "@/lib/client/urologicsQuery";
import { courseSlug, findCourse } from "@/lib/course-navigation";
import type { PlaybackResponse, VideoItem, VideoLibraryResponse } from "./types";
import { isUnlocked } from "./videoUtils";
import { VIDEO_PROGRESS_PATH, type ProgressResponse } from "./courseProgress";
import CourseSidebar from "./CourseSidebar";
import LessonTests from "./LessonTests";
import LessonSheet from "./LessonSheet";
import ModernVideoPlayer from "./ModernVideoPlayer";
import LockedVideoAccessPanel from "./LockedVideoAccessPanel";

const libraryPath = "/api/urologics/videos/library";
export default function CoursePage({ slug }: { slug: string }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const [sheetOpen, setSheetOpen] = useState(false);
  const library = useQuery({ queryKey: accountQueryKey(user?.uid, libraryPath), queryFn: ({ signal }) => readUrologicsJson<VideoLibraryResponse>(libraryPath, user, signal), enabled: !authLoading });
  const history = useQuery({ queryKey: accountQueryKey(user?.uid, VIDEO_PROGRESS_PATH), queryFn: ({ signal }) => readUrologicsJson<ProgressResponse>(VIDEO_PROGRESS_PATH, user, signal), enabled: !authLoading && !!user });
  const section = findCourse(library.data?.sections || [], slug);
  const progress = useMemo(() => new Map((history.data?.items || []).map(item => [item.videoId, item])), [history.data]);
  const requestedId = search.get("lesson");
  const selected = section?.videos.find(video => video.id === requestedId) || section?.videos.find(isUnlocked) || section?.videos[0];
  const playbackPath = selected ? `/api/urologics/videos/${encodeURIComponent(selected.id)}/play` : "";
  const playback = useQuery({ queryKey: accountQueryKey(user?.uid, playbackPath), queryFn: ({ signal }) => readUrologicsJson<PlaybackResponse>(playbackPath, user, signal), enabled: !authLoading && !!selected && isUnlocked(selected), staleTime: 0, gcTime: 0 });
  const renewPlayback = useCallback(() => readUrologicsJson<PlaybackResponse>(playbackPath, user), [playbackPath, user]);
  const selectLesson = (video: VideoItem) => {
    if (!section) return;
    router.replace(`/courses/${encodeURIComponent(courseSlug(section))}?lesson=${encodeURIComponent(video.id)}`, { scroll: false });
    setSheetOpen(false);
  };
  const completed = section?.videos.filter(video => progress.get(video.id)?.completed).length || 0;
  const contents = (close?: () => void) => section ? <CourseSidebar section={section} progress={progress} progressLoading={!!user && history.isPending} progressError={history.isError} onRetryProgress={() => void history.refetch()} selectedVideoId={selected?.id} playingId={playback.isFetching ? selected?.id : null} onVideoClick={video => { selectLesson(video); close?.(); }} /> : null;
  return <main className="course-page min-h-dvh bg-[var(--background)] text-[var(--text-primary)] lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
    <UrologicsHeader courseTitle={section?.title || "Course"} />
    {authLoading || library.isPending ? <div role="status" className="grid min-h-64 place-items-center text-sm text-[var(--text-secondary)]">Loading course…</div> : library.isError ? <div role="alert" className="p-8"><p>Unable to load this course.</p><button className="mt-3 underline" onClick={() => void library.refetch()}>Try again</button></div> : !section ? <div className="p-8"><h1 className="text-xl font-semibold">Course not found</h1><Link href="/courses" className="mt-4 inline-block underline">Browse courses</Link></div> : <div className="mx-auto grid w-full max-w-[1600px] min-h-0 flex-1 gap-5 p-3 sm:p-5 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="hidden min-h-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:block">{contents()}</aside>
      <div className="urologics-thin-scrollbar min-w-0 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        {selected && !isUnlocked(selected) ? <LockedVideoAccessPanel video={selected} /> : <ModernVideoPlayer playback={playback.data || null} loading={!!selected && (playback.isPending || (!!user && history.isPending))} error={playback.error?.message} onRetry={() => void playback.refetch()} renewPlayback={renewPlayback} lessonContents={contents} />}
        {selected && <div className="px-1 pb-5 pt-4 sm:pt-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]"><span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--surface-muted)] px-2 py-1.5"><Video size={13} />Video lesson</span><span>Lesson {section.videos.indexOf(selected) + 1} of {section.videos.length}</span>{progress.get(selected.id)?.completed && <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1.5 font-semibold text-[var(--accent-strong)]"><Check size={13} />Completed</span>}</div>
          <h1 className="mt-3 text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{selected.title}</h1>
                  <SaveItem type="video" targetId={selected.id} title={selected.title} />
        </div>}
        <button type="button" aria-haspopup="dialog" onClick={() => setSheetOpen(true)} className="mb-5 flex min-h-12 w-full items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold lg:hidden"><ListVideo size={18} className="text-[var(--accent-strong)]" />Lesson contents<span className="ml-auto text-xs font-normal text-[var(--text-secondary)]">{history.isError || (!!user && history.isPending) ? "—" : completed} / {section.videos.length}</span><ChevronRight size={16} /></button>
        {selected && isUnlocked(selected) && user ? <LessonTests key={selected.id} videoId={selected.id}>
          <Certificates courseVideoIds={section.videos.map(video => video.id)} completedLessons={completed} totalLessons={section.videos.length} progressUnavailable={history.isError || (!!user && history.isPending)} />
        </LessonTests> : null}
      </div>
      <LessonSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>{contents()}</LessonSheet>
    </div>}
  </main>;
}

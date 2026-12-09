import { useEffect, useRef, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthProvider";
import { accountQueryKey } from "@/lib/client/urologicsQuery";
import { writeStudentJson } from "@/lib/client/writeStudentJson";
import { VIDEO_PROGRESS_PATH, type LessonProgress, type ProgressResponse } from "./courseProgress";

type YouTubePlayer = {getCurrentTime():number; getDuration():number; getPlayerState():number};
type YouTubeApi = {Player: new (frame:HTMLIFrameElement,options:object)=>YouTubePlayer};
type YouTubeWindow = Window & {YT?:YouTubeApi;onYouTubeIframeAPIReady?:()=>void};
let apiPromise:Promise<YouTubeApi>|undefined;
function youtubeApi() {
  const host = window as YouTubeWindow;
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (!apiPromise) {
    apiPromise = new Promise<YouTubeApi>((resolve,reject)=>{
      const prior=host.onYouTubeIframeAPIReady;
      host.onYouTubeIframeAPIReady=()=>{prior?.(); if(host.YT)resolve(host.YT);};
      const script=document.createElement("script");
      script.src="https://www.youtube.com/iframe_api";
      script.onerror=()=>{apiPromise=undefined;reject(new Error("YouTube progress unavailable."));};
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

export function useLessonProgress(id: string | undefined, video: RefObject<HTMLVideoElement | null>, frame: RefObject<HTMLIFrameElement | null>) {
  const { user } = useAuth();
  const queries = useQueryClient();
  const accountRef = useRef(user);
  useEffect(() => { accountRef.current = user; }, [user]);
  useEffect(() => {
    if (!id) return;
    const videoId = id;
    const account = accountRef.current;
    const key = accountQueryKey(account?.uid, VIDEO_PROGRESS_PATH);
    const cached = () => queries.getQueryData<ProgressResponse>(key)?.items?.find(item => item.videoId === videoId);
    let active = true, pending = false, finalSave = false, endedPending = false;
    let done = cached()?.completed || false;
    let lastPosition = 0, length = 0;
    let watched = cached()?.watchedSeconds || 0, lastSaved = watched;
    const node = video.current;
    let player: YouTubePlayer | undefined;
    let restoredPosition = false;
    function publish(row: LessonProgress) {
      queries.setQueryData<ProgressResponse>(key, previous => ({ ...previous, items: [...(previous?.items || []).filter(item => item.videoId !== videoId), row] }));
    }
    function save(ended = false) {
      if (!account?.email || !length || done) return;
      if (pending) { finalSave = true; endedPending ||= ended; return; }
      pending = true;
      const submitted = watched;
      void writeStudentJson<{ progress: LessonProgress }>("/api/urologics/videos/" + encodeURIComponent(videoId) + "/progress",
        { watchedSeconds: submitted, lastPositionSeconds: lastPosition, durationSeconds: length, completed: ended }, account)
        .then(({ progress }) => {
          lastSaved = submitted; done = progress.completed;
          const current = cached();
          publish({ ...progress, watchedSeconds: Math.max(progress.watchedSeconds, current?.watchedSeconds || 0), percentComplete: Math.max(progress.percentComplete, current?.percentComplete || 0) });
          if (done) void queries.invalidateQueries({ queryKey: accountQueryKey(account.uid, "/api/urologics/me/certificates") });
        }).catch(() => { /* Retry on the next sample or pause without blocking playback. */ })
        .finally(() => {
          pending = false;
          if (finalSave) { const ended = endedPending; finalSave = false; endedPending = false; if (watched > lastSaved || ended) save(ended); }
        });
    }
    function sample(ended = false) {
      const position = node?.currentTime ?? player?.getCurrentTime?.() ?? 0;
      const duration = node?.duration ?? player?.getDuration?.() ?? 0;
      if (!Number.isFinite(duration) || duration <= 0) return;
      // Do not replace an unavailable persisted history with an empty local one.
      if (account && queries.getQueryState(key)?.status !== "success") { lastPosition = position; return; }
      const existing = cached();
      watched = Math.max(watched, existing?.watchedSeconds || 0);
      done ||= existing?.completed || false;
      const delta = position - lastPosition;
      // Seeking is not watch time. Allow up to 2x speed between one-second samples.
      if (delta > 0 && delta <= 4) watched = Math.min(duration, watched + delta);
      length = duration; lastPosition = position;
      publish({ videoId, watchedSeconds: watched, durationSeconds: duration, lastPositionSeconds: position, percentComplete: Math.min(100, 100 * watched / duration), completed: done });
      if (ended || watched - lastSaved >= 20 || (!done && watched >= 0.9 * length)) save(ended);
    }
    function restorePosition() {
      if (restoredPosition || !node || !Number.isFinite(node.duration)) return;
      const saved = cached();
      console.debug("COURSE_RESUME", videoId, node.duration, saved);
      restoredPosition = true;
      if (saved && !saved.completed && saved.lastPositionSeconds > 0) node.currentTime = Math.min(saved.lastPositionSeconds, Math.max(0, node.duration - 1));
      lastPosition = node?.currentTime || 0;
    }
    if (frame.current) {
      const current = frame.current;
      void youtubeApi().then(api => { if (active) player = new api.Player(current, { events: { onStateChange: ({ data }: { data: number }) => { if (active && data === 0) sample(true); if (active && data === 2) { sample(); save(); } } } }); }).catch(() => {});
    }
    const onEnd = () => sample(true);
    const onPause = () => { sample(); save(); };
    node?.addEventListener("loadedmetadata", restorePosition);
    node?.addEventListener("durationchange", restorePosition);
    if (node && node.readyState >= 1) restorePosition();
    node?.addEventListener("ended", onEnd);
    node?.addEventListener("pause", onPause);
    const timer = window.setInterval(() => sample(!!node?.ended || player?.getPlayerState?.() === 0), 1000);
    return () => {
      active = false; clearInterval(timer);
      node?.removeEventListener("loadedmetadata", restorePosition);
      node?.removeEventListener("durationchange", restorePosition);
      node?.removeEventListener("ended", onEnd); node?.removeEventListener("pause", onPause);
      sample(); if (watched > lastSaved) save();
    };
  }, [id, user?.uid, queries, video, frame]);
}

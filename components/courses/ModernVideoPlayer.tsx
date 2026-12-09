"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ListVideo, Loader2, Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Settings2, Volume2, VolumeX } from "lucide-react";
import type { PlaybackResponse } from "./types";
import { formatTime, getThumbnail, getYoutubeEmbedUrl } from "./videoUtils";
import { appPath } from "@/lib/app-path";
import { attachSignedPlayback } from "@/lib/client/signedPlayback";
import { useLessonProgress } from "./useLessonProgress";
import LessonSheet from "./LessonSheet";

type PlayerProps = {
  playback: PlaybackResponse | null; loading?: boolean; error?: string; onRetry?: () => void;
  renewPlayback?: () => Promise<PlaybackResponse>;
  lessonContents?: (close: () => void) => ReactNode;
};
const control = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// Fullscreen belongs to this stable shell, not to the lesson-keyed media element.
export default function ModernVideoPlayer({ playback, loading, error, onRetry, renewPlayback, lessonContents }: PlayerProps) {
  const shell = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false);
  const [lessonsOpen, setLessonsOpen] = useState(false);
  useEffect(() => {
    const change = () => { const active = document.fullscreenElement === shell.current; setFullscreen(active); if (!active) setLessonsOpen(false); };
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!fallbackFullscreen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !lessonsOpen) setFallbackFullscreen(false); };
    document.addEventListener("keydown", escape);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", escape); };
  }, [fallbackFullscreen, lessonsOpen]);
  const expanded = fullscreen || fallbackFullscreen;
  async function toggleFullscreen() {
    setLessonsOpen(false);
    if (document.fullscreenElement === shell.current) { await document.exitFullscreen(); return; }
    if (fallbackFullscreen) { setFallbackFullscreen(false); return; }
    if (!shell.current?.requestFullscreen) { setFallbackFullscreen(true); return; }
    try { await shell.current.requestFullscreen(); } catch { setFallbackFullscreen(true); }
  }
  return <div ref={shell} data-course-player className={`course-player overflow-hidden bg-black text-white ${fallbackFullscreen ? "fixed inset-0 z-[100] h-dvh w-screen" : expanded ? "relative h-full w-full" : "relative aspect-video rounded-xl border border-[var(--border)] sm:rounded-2xl"}`}>
    {loading || !playback ? <div className="grid h-full min-h-48 place-items-center p-6 text-center" role={error ? "alert" : "status"}><div className="flex flex-col items-center gap-3">{loading && <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />}<p>{error || (loading ? "Loading video..." : "Select a lesson to begin")}</p>{error && <button className="rounded-full border border-white/30 px-4 py-2" onClick={onRetry}>Try again</button>}{expanded && <button className={control} aria-label="Exit fullscreen" onClick={() => void toggleFullscreen()}><Minimize2 size={20} /></button>}</div></div> : <VideoPlayer key={playback.video.id} playback={playback} renewPlayback={renewPlayback} fullscreen={expanded} toggleFullscreen={() => void toggleFullscreen()} onLessons={lessonContents ? () => setLessonsOpen(true) : undefined} />}
    {lessonContents && <LessonSheet open={lessonsOpen && expanded} onClose={() => setLessonsOpen(false)} fullscreen>{lessonContents(() => setLessonsOpen(false))}</LessonSheet>}
  </div>;
}

function VideoPlayer({ playback, renewPlayback, fullscreen, toggleFullscreen, onLessons }: { playback: PlaybackResponse; renewPlayback?: () => Promise<PlaybackResponse>; fullscreen: boolean; toggleFullscreen: () => void; onLessons?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveringControls = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(playback.video.durationSeconds || (playback.video.durationMinutes || 0) * 60);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(false);
  const [buffering, setBuffering] = useState(true);
  const [playbackError, setPlaybackError] = useState("");
  useLessonProgress(playback.video.id, videoRef, frameRef);
  const { video, playback: source } = playback;
  const youtube = source.provider === "youtube";
  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;
    let active = true;
    void player.play().catch(() => { if (active && !player.error) { setBuffering(false); setShowControls(true); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!buffering || youtube) return;
    const timer = setTimeout(() => { videoRef.current?.pause(); setBuffering(false); setShowControls(true); setPlaybackError("Video is taking too long to load. Press Play to retry."); }, 20000);
    return () => clearTimeout(timer);
  }, [buffering, youtube]);
  useEffect(() => {
    if (source.provider !== "storage" || !videoRef.current || !renewPlayback) return;
    return attachSignedPlayback(videoRef.current, source, async () => {
      const result = await renewPlayback();
      if (result.playback.provider !== "storage") throw new Error("Playback source changed");
      return result.playback;
    }, message => { setPlaying(false); setBuffering(false); setShowControls(true); setPlaybackError(message); });
  }, [source, renewPlayback]);
  useEffect(() => () => { if (controlsTimer.current) clearTimeout(controlsTimer.current); }, []);
  function scheduleHide() {
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
    if (!videoRef.current || videoRef.current.paused) return;
    controlsTimer.current = setTimeout(() => {
      if (!hoveringControls.current && !settingsRef.current && !(controlsRef.current?.contains(document.activeElement) && document.activeElement?.matches(":focus-visible"))) setShowControls(false);
    }, 3000);
  }
  function reveal() { setShowControls(true); scheduleHide(); }
  function seekBy(seconds: number) {
    const player = videoRef.current;
    if (player && Number.isFinite(player.duration)) player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + seconds));
    reveal();
  }
  async function togglePlay() {
    const player = videoRef.current;
    if (!player) return;
    reveal();
    if (!player.paused) { player.pause(); return; }
    setPlaybackError(""); setBuffering(true);
    if (player.error || playbackError) player.load();
    try { await player.play(); } catch { setPlaying(false); setBuffering(false); setPlaybackError("Playback could not start. Press Play to try again."); }
  }
  function mute() { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; reveal(); }
  function changeSpeed(value: number) { setSpeed(value); if (videoRef.current) videoRef.current.playbackRate = value; }
  const fullscreenButton = <button type="button" className={control} aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}</button>;
  const listButton = fullscreen && onLessons ? <button type="button" className={`${control} border border-white/25 bg-black/50`} aria-label="Open lesson contents" aria-haspopup="dialog" onClick={onLessons}><ListVideo size={20} /></button> : null;
  return <div className="relative h-full w-full" onPointerMove={reveal} onTouchStart={reveal} onFocus={reveal} onKeyDown={event => {
    if (youtube || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLButtonElement) return;
    if ([" ", "ArrowLeft", "ArrowRight", "m", "f"].includes(event.key)) event.preventDefault();
    if (event.key === " ") void togglePlay();
    if (event.key === "ArrowLeft") seekBy(-10);
    if (event.key === "ArrowRight") seekBy(10);
    if (event.key === "m") mute();
    if (event.key === "f") toggleFullscreen();
  }}>
    {youtube ? <>
      <iframe ref={frameRef} src={getYoutubeEmbedUrl(source.url) + (getYoutubeEmbedUrl(source.url).includes("?") ? "&" : "?") + "enablejsapi=1&fs=0"} title={video.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" className="h-[calc(100%-44px)] w-full" />
      <div className="absolute inset-x-0 bottom-0 flex h-11 items-center justify-between bg-black px-2"><div>{listButton}</div>{fullscreenButton}</div>
    </> : <>
      <video ref={videoRef} src={source.provider === "storage" ? source.url : appPath(`/api/urologics/videos/${encodeURIComponent(video.id)}/stream`)} poster={getThumbnail(video) || undefined} preload="auto" autoPlay controls={false} controlsList="nodownload noplaybackrate" disablePictureInPicture playsInline tabIndex={0} aria-label={video.title} onClick={() => { if (!showControls) reveal(); else void togglePlay(); }} onContextMenu={event => event.preventDefault()}
        onLoadedMetadata={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime || 0)}
        onVolumeChange={event => { setVolume(event.currentTarget.volume); setMuted(event.currentTarget.muted); }}
        onWaiting={() => setBuffering(true)} onLoadStart={() => { setBuffering(true); setPlaybackError(""); }} onSeeking={() => setBuffering(true)}
        onSeeked={() => { if (videoRef.current && videoRef.current.readyState >= 3) setBuffering(false); }} onCanPlay={() => setBuffering(false)}
        onPlaying={() => { setPlaying(true); setBuffering(false); setPlaybackError(""); }}
        onEnded={() => { setPlaying(false); setBuffering(false); setShowControls(true); }}
        onError={() => { if (source.provider === "storage" && renewPlayback) return; setPlaying(false); setBuffering(false); setShowControls(true); setPlaybackError("Unable to load this video. Select the lesson again to retry."); }}
        onPlay={() => { setPlaying(true); reveal(); }} onPause={() => { setPlaying(false); setShowControls(true); if (controlsTimer.current) clearTimeout(controlsTimer.current); }}
        className="h-full w-full object-contain" />
      {!playing && !buffering && !playbackError && <button type="button" aria-label="Play video" className="absolute left-1/2 top-[42%] grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/50 bg-black/40 text-white" onClick={() => void togglePlay()}><Play size={24} fill="currentColor" /></button>}
      {(buffering || playbackError) && <div role={playbackError ? "alert" : "status"} className="pointer-events-none absolute inset-0 flex items-center justify-center p-5 pb-24"><div className="flex max-w-sm flex-col items-center gap-2 rounded-xl bg-black/75 px-4 py-3 text-center text-sm">{!playbackError && <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />}<span>{playbackError || "Loading video..."}</span></div></div>}
      <div ref={controlsRef} data-player-controls aria-hidden={!showControls} inert={!showControls} className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/90 to-transparent px-2 pb-1 pt-5 text-white transition-opacity duration-200 sm:px-4 sm:pb-2 ${showControls ? "opacity-100" : "pointer-events-none opacity-0"}`} onPointerEnter={() => { hoveringControls.current = true; reveal(); }} onPointerLeave={() => { hoveringControls.current = false; scheduleHide(); }} onBlur={() => scheduleHide()}>
        <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 1)} disabled={!duration} aria-label="Seek video" aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`} onChange={event => { if (videoRef.current) videoRef.current.currentTime = Number(event.target.value); reveal(); }} className="course-seek block h-5 w-full cursor-pointer accent-[var(--accent)]" style={{ background: `linear-gradient(to right, var(--accent) ${duration ? currentTime / duration * 100 : 0}%, #ffffff40 0) center / 100% 4px no-repeat` }} />
        <div className="flex items-center gap-0 sm:gap-1">
          {listButton}
          <button type="button" className={control} aria-label={playing ? "Pause" : "Play"} onClick={() => void togglePlay()}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
          <button type="button" className={`${control} hidden sm:grid`} aria-label="Back 10 seconds" onClick={() => seekBy(-10)}><RotateCcw size={19} /></button>
          <button type="button" className={`${control} hidden sm:grid`} aria-label="Forward 10 seconds" onClick={() => seekBy(10)}><RotateCw size={19} /></button>
          <button type="button" className={control} aria-label={muted || volume === 0 ? "Unmute" : "Mute"} onClick={mute}>{muted || volume === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
          <span className="min-w-0 flex-1 whitespace-nowrap px-1 text-[10px] tabular-nums sm:text-xs">{formatTime(currentTime)} / {formatTime(duration)}</span>
          <div className="relative"><button type="button" className={control} aria-label="Playback settings" aria-expanded={settingsOpen} onClick={() => { settingsRef.current = !settingsOpen; setSettingsOpen(!settingsOpen); reveal(); }}><Settings2 size={20} /></button>
            {settingsOpen && <div className="absolute bottom-14 right-0 w-56 space-y-4 rounded-xl border border-white/20 bg-[#111827] p-4 text-sm shadow-xl">
              <label className="flex items-center justify-between gap-3">Speed<select aria-label="Playback speed" value={speed} onChange={event => changeSpeed(Number(event.target.value))} className="rounded-md bg-white/10 p-2 text-white">{[0.75, 1, 1.25, 1.5, 2].map(value => <option key={value} value={value} className="bg-slate-900">{value}x</option>)}</select></label>
              <label className="block">Volume<input aria-label="Volume" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} className="mt-2 block w-full accent-[var(--accent)]" onChange={event => { if (videoRef.current) { videoRef.current.volume = Number(event.target.value); videoRef.current.muted = false; } }} /></label>
              <div className="flex justify-between sm:hidden"><button type="button" className={control} aria-label="Back 10 seconds" onClick={() => seekBy(-10)}><RotateCcw size={19} /></button><span className="self-center text-xs">10 seconds</span><button type="button" className={control} aria-label="Forward 10 seconds" onClick={() => seekBy(10)}><RotateCw size={19} /></button></div>
              <button type="button" className="w-full rounded-lg bg-white/10 py-2" onClick={() => { settingsRef.current = false; setSettingsOpen(false); reveal(); }}>Done</button>
            </div>}
          </div>
          {fullscreenButton}
        </div>
      </div>
    </>}
  </div>;
}

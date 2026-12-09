export const VIDEO_PROGRESS_PATH = "/api/urologics/me/video-progress";
export type LessonProgress = {
  videoId: string;
  watchedSeconds: number;
  durationSeconds: number;
  lastPositionSeconds: number;
  percentComplete: number;
  completed: boolean;
};
export type ProgressResponse = { items: LessonProgress[] };

export function lessonPercent(progress?: LessonProgress) {
  if (progress?.completed) return 100;
  const value = progress?.percentComplete ?? 0;
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
}

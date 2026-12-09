import { Check } from "lucide-react";
import { lessonPercent, type LessonProgress } from "./courseProgress";

export default function ProgressRing({ progress, selected = false }: { progress?: LessonProgress; selected?: boolean }) {
  const percent = lessonPercent(progress);
  const label = progress?.completed ? "Completed" : percent > 0 ? `${Math.round(percent)}% watched` : "Not started";
  return <span role="img" aria-label={label} className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${progress?.completed ? "bg-[var(--accent-strong)] text-[var(--surface)]" : "text-[var(--accent-strong)]"}`}>
    {progress?.completed ? <Check size={18} aria-hidden="true" strokeWidth={3} /> : <>
      <svg viewBox="0 0 36 36" className="h-8 w-8 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="none" stroke="var(--border-strong)" strokeWidth="2.5" />
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100" strokeDasharray={`${percent} 100`} />
      </svg>
      {selected && <span className="absolute h-2 w-2 rounded-full bg-[var(--accent-strong)]" />}
    </>}
  </span>;
}

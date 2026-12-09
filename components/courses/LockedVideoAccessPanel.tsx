import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import type { VideoItem } from "./types";
const PRICING_URL = "https://urologics.co.uk/pricing";
const COURSE_INQUIRY_MAIL = "mailto:ankitgoel042@gmail.com?subject=I%20want%20to%20inquire%20about%20your%20courses";
export default function LockedVideoAccessPanel({ video }: { video: VideoItem }) {
  return (
    <div className="grid min-h-[520px] place-items-center rounded-[30px] border border-amber-200 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.18),transparent_36%),linear-gradient(135deg,var(--surface-raised),var(--surface-tint))] p-8 text-center shadow-[0_16px_40px_var(--shadow-soft)]">
      <div className="max-w-2xl">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-[28px] bg-amber-50 text-amber-700 shadow-[0_16px_40px_rgba(245,158,11,0.22)]">
          <LockKeyhole className="h-10 w-10" />
        </div>
        <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          <VideoItemLabel />
          Restricted content
        </div>
        <h2 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
          {video.title}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
          Please purchase this course to access it&apos;s content, contact{" "}
          <a
            href={COURSE_INQUIRY_MAIL}
            className="font-semibold text-[var(--accent-strong)] underline underline-offset-4"
          >
            ankitgoel042@gmail.com
          </a>{" "}
          to know more about this.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href={PRICING_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)]"
          >
            View Pricing Plans
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href={COURSE_INQUIRY_MAIL}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)]"
          >
            <Mail className="h-4 w-4" />
            Email Us
          </a>
        </div>
      </div>
    </div>
  );
}

function VideoItemLabel() {
  return <LockKeyhole className="h-3.5 w-3.5" />;
}

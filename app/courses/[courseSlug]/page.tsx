import { Suspense } from "react";
import CoursePage from "@/components/courses/CoursePage";

export default async function Page({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  return <Suspense fallback={<div className="p-8" role="status">Loading course…</div>}><CoursePage slug={courseSlug} /></Suspense>;
}

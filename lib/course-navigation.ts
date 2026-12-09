import type { VideoSection } from "@/components/courses/types";

export function courseSlug(section: Pick<VideoSection, "id" | "title">) {
  const name = section.title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "course";
  return `${name}--${section.id}`;
}

export function findCourse(sections: VideoSection[], slug: string) {
  // Keep links working when a course is renamed.
  return sections.find(section => slug === courseSlug(section) || slug === section.id || slug.endsWith(`--${section.id}`));
}

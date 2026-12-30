export const assessmentLabels = {
  chapter: "Chapter",
  mock: "Mini Mock",
  "grand-mock": "Grand Mock",
} as const;

export type AssessmentCategory = keyof typeof assessmentLabels;

export function isAssessmentCategory(value: unknown): value is AssessmentCategory {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(assessmentLabels, value);
}

// Legacy titles are grouped at read time. Never move a saved course reference.
export function assessmentCategory(item: { title?: unknown; type?: unknown; category?: unknown }) {
  if (isAssessmentCategory(item.category)) return item.category;
  if (/\bchapter[\s_\u2010-\u2015-]*wise(?=$|[^a-z])/i.test(String(item.title ?? ""))) return "chapter";
  return isAssessmentCategory(item.type) ? item.type : "mock";
}

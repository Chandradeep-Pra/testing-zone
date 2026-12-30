import { assessmentCategory } from "./assessmentCategory";
import type { Mock } from "@/data/sample-mocks";

export type Quiz = Mock & {bankIds?:string[];questionIds?:string[]};
export const groupOf = (item:Mock) => assessmentCategory(item);
export const testLabel = (item:Mock) => ({chapter:"Chapter-wise",mock:"Mini Mock","grand-mock":"Grand Mock"})[groupOf(item)];

export function assessments(mocks:Mock[],quizzes:Quiz[]) {
  const linked = new Set(mocks.map(m=>m.quizId || m.quiz?.id || m.id));
  const standalone = quizzes.filter(q=>(q.type==="chapter" || groupOf(q)==="chapter") && !linked.has(q.id) && q.access?.allowed)
    .map(q=>({...q,standalone:true,questionCount:q.questionIds?.length}));
  return [...mocks,...standalone];
}

export function lessonTests(keys:string[],mocks:Mock[],quizzes:Quiz[]) {
  const refs = new Set(keys);
  const targets = quizzes.filter(q=>refs.has("quizzes/"+q.id) ||
    q.bankIds?.some(id=>refs.has("chapters/"+id)));
  const linked = new Set(targets.map(q=>q.id));
  const scheduled = mocks.filter(m=>refs.has("mocks/"+m.id) || linked.has(m.quizId || m.quiz?.id || m.id));
  return assessments(scheduled,targets).filter(item=>groupOf(item)==="chapter");
}

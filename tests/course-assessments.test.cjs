const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
function load(file,mocks={}) {
  const source=ts.transpileModule(fs.readFileSync(file,"utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
  }).outputText;
  const exports={};
  new Function("exports","require",source)(exports,name=>mocks[name]??require(name));
  return exports;
}
const learning=load("lib/learning.ts",{"./assessmentCategory":load("lib/assessmentCategory.ts")});
const q={id:"q",type:"chapter",title:"Stones",bankIds:["bank"],access:{allowed:true}};
const event={id:"scheduled",title:"Chapter-wise stones",quizId:"q",type:"mock"};
test("saved category wins, legacy titles still work",()=>{
  assert.equal(learning.groupOf(event),"chapter");
  assert.equal(learning.groupOf({...event,category:"mock"}),"mock");
  assert.equal(learning.groupOf({...event,category:"grand-mock"}),"grand-mock");
  assert.equal(learning.groupOf({type:"mock",title:"Small"}),"mock");
});
test("resolve assigned tests without duplicating scheduled quizzes",()=>{
  assert.deepEqual(learning.assessments([event],[q]),[event]);
  for(const key of ["mocks/scheduled","quizzes/q","chapters/bank"]) {
    assert.deepEqual(learning.lessonTests([key],[event],[q]),[event]);
  }
  assert.equal(learning.lessonTests(["quizzes/q"],[],[q])[0].standalone,true);
  assert.equal(learning.lessonTests(["quizzes/q"],[],[{...q,access:{allowed:false}}]).length,0);
  assert.equal(learning.lessonTests(["quizzes/other"],[event],[q]).length,0);
});
test("Tests precedes Certificates and selected lesson controls which card appears",()=>{
  const React=require("react");
  const {renderToStaticMarkup}=require("react-dom/server");
  let keys=["quizzes/q"];
  const component=load("components/courses/LessonTests.tsx",{
    "@/lib/learning":learning,"@/components/auth/AuthProvider":{useAuth:()=>({user:{uid:"abc"}})},
    "@/lib/client/urologicsQuery":{accountQueryKey:(_,p)=>p},
    "@tanstack/react-query":{useQuery:({queryKey})=>({data:queryKey==="lesson-assessments"?{events:[],questions:[q]}:{tests:keys}})},
    "next/link":{default:"a"},
  }).default;
  const show=()=>renderToStaticMarkup(React.createElement(component,{videoId:"v"},"Original certificate"));
  assert.match(show(),/Tests.*Certificates.*practice\/q.*Stones/);
  keys=[];
  assert.match(show(),/Original certificate/);
  assert.doesNotMatch(show(),/Stones/);
});

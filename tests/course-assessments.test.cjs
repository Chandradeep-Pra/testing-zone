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
  let score=null, events=[];
  let keys=["quizzes/q"];
  const component=load("components/courses/LessonTests.tsx",{
    "@/lib/learning":learning,"@/components/auth/AuthProvider":{useAuth:()=>({user:{uid:"abc"}})},
    "@/lib/client/urologicsQuery":{accountQueryKey:(_,p)=>["urologics","abc",p]},
    "@tanstack/react-query":{useQuery:({queryKey:[,,queryKey]})=>({data:queryKey==="lesson-assessments"?{events,questions:[q]}:queryKey.includes("lesson-score")?{score,total:10}:{tests:keys}})},
    "next/link":{default:"a"},
  }).default;
  const show=()=>renderToStaticMarkup(React.createElement(component,{videoId:"v"},"Original certificate"));
  assert.match(show(),/Tests.*Certificates.*practice\/q.*Stones/);
  assert.doesNotMatch(show(),/Reattempt/);
  score=0;
  assert.match(show(),/Last score 0%.*Reattempt/);
  events=[{...event,hasAttempted:true,userAttempt:{score:3}}];
  score=8;
  assert.match(show(),/scheduled\/result.*Last score 8\/10.*Review answers.*scheduled\/rules.*Reattempt/);
  keys=[];
  assert.match(show(),/Original certificate/);
  assert.doesNotMatch(show(),/Stones/);
});

test("locked details stay visible only within the same account and folder",()=>{
  const React=require("react");
  const {renderToStaticMarkup}=require("react-dom/server");
  let opts;
  const lesson=load("components/courses/LessonTests.tsx",{
    "@/lib/learning":learning,"@/components/auth/AuthProvider":{useAuth:()=>({user:{uid:"a"}})},
    "@/lib/client/urologicsQuery":{accountQueryKey:(uid,p)=>["urologics",uid,p]},
    "@tanstack/react-query":{useQuery:o=>{opts=o;return {data:{course:{title:"Course"}}}}},
    "next/link":{default:"a"},
  });
  const panel=load("components/courses/LockedVideoAccessPanel.tsx",{"./LessonTests":lesson,"next/link":{default:"a"}}).default;
  const html=renderToStaticMarkup(React.createElement(panel,{video:{id:"v",sectionId:"s",description:"Imported from Google Drive into A"}}));
  assert.doesNotMatch(html,/About the course|Imported from/);
  const prior={course:{title:"Previous"}};
  const reuse=(uid,s)=>opts.placeholderData(prior,{queryKey:["urologics",uid,"old",s]});
  assert.equal(reuse("a","s"),prior);
  assert.equal(reuse("b","s"),undefined);
  assert.equal(reuse("a","other"),undefined);
});

test("My Space renders two upcoming classes and the saved video deep link",()=>{
  const React=require("react");
  const {renderToStaticMarkup}=require("react-dom/server");
  const classes=[1,2,3].map(id=>({id,name:"Class "+id,startsAt:new Date(Date.now()-60000).toISOString(),endsAt:new Date(Date.now()+60000).toISOString(),zoomUrl:"https://zoom.us/j/123"}));
  const page=load("app/my-space/page.tsx",{
    "next/link":{default:"a"},"@/components/brand/UrologicsHeader":{default:()=>null},
    "@/components/auth/AuthProvider":{useAuth:()=>({user:{uid:"a"}})},
    "@/components/SavedItems":{base:"/",labels:{video:"Video"},SaveItem:()=>null,useSaved:()=>({data:{items:[{id:"b",type:"video",targetId:"v",title:"RCC"}]}})},
    "@/lib/course-navigation":{courseSlug:()=>"section"},
    "@/lib/client/urologicsQuery":{accountQueryKey:(_,p)=>p},
    "@tanstack/react-query":{useQuery:({queryKey})=>({data:queryKey.includes("classes")?{classes}:{sections:[{videos:[{id:"v"}]}]}})},
  }).default;
  const html=renderToStaticMarkup(React.createElement(page));
  assert.match(html,/View all.*Class 1.*Join now.*Class 2.*section\?lesson=v.*RCC/);
  assert.doesNotMatch(html,/Class 3/);
});

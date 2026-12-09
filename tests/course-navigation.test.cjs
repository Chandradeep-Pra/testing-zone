const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const vm = require('node:vm');
function load(file) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText, {exports});
  return exports;
}
const {courseSlug, findCourse} = load('lib/course-navigation.ts');
const {lessonPercent} = load('components/courses/courseProgress.ts');
test('duplicate course names retain distinct routes and old names resolve by ID', () => {
  const courses = [{id:'one', title:'Renal / Imaging'}, {id:'two', title:'Renal / Imaging'}];
  assert.notEqual(courseSlug(courses[0]), courseSlug(courses[1]));
  assert.equal(findCourse(courses, 'old-course-name--two'), courses[1]);
  assert.equal(findCourse(courses, 'missing'), undefined);
  assert.equal(courseSlug({id:'three',title:'\u00c9valuation'}), 'evaluation--three');
});
test('progress handles completed thresholds, unknown values, and corrupt percentages', () => {
  assert.equal(lessonPercent({completed:true,percentComplete:90}),100);
  assert.equal(lessonPercent({percentComplete:42}),42);
  assert.equal(lessonPercent({percentComplete:-10}),0);
  assert.equal(lessonPercent({percentComplete:200}),100);
  assert.equal(lessonPercent({percentComplete:NaN}),0);
  assert.equal(lessonPercent(),0);
});

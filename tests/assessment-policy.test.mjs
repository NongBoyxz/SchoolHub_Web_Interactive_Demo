import test from 'node:test';
import assert from 'node:assert/strict';
import {assessmentGroups,isMilitaryClub,militaryYear} from '../public/app/assessment-policy.js';
import {readFileSync} from 'node:fs';
const roster=Array.from({length:70},(_,i)=>({id:'s'+i,grade:i%3+4}));
test('ordinary activities always have one assessment group regardless of old grouping or roster size',()=>{
 for(const kind of ['club','community','scout']){const groups=assessmentGroups({kind,label:'คอมพิวเตอร์',students:roster},{grouping:'cohort'});assert.equal(groups.length,1);assert.deepEqual(groups[0].students,roster);}
 assert.equal(assessmentGroups({kind:'club',label:'คอมพิวเตอร์',students:[]}).length,1);
 assert.equal(isMilitaryClub('community','นักศึกษาวิชาทหาร'),false);
});
test('military club always has exactly three year groups, even when blank; overrides win and no student is lost',()=>{
 const data={kind:'club',label:'ชุมนุม นักศึกษาวิชาทหาร',students:roster};const groups=assessmentGroups(data,{grouping:'all',militaryYears:{s0:3}});
 assert.deepEqual(groups.map(g=>g.label),['ปี 1','ปี 2','ปี 3']);assert.equal(groups.flatMap(g=>g.students).length,70);assert.ok(groups[2].students.some(s=>s.id==='s0'));assert.equal(new Set(groups.flatMap(g=>g.students.map(s=>s.id))).size,70);
 assert.deepEqual(assessmentGroups({...data,students:[]}).map(g=>g.students.length),[0,0,0]);
 assert.equal(militaryYear({id:'odd',grade:3}),null);assert.throws(()=>assessmentGroups({...data,students:[{id:'odd',grade:3}]}),/ระบุชั้นปี/);assert.equal(assessmentGroups({...data,students:[{id:'odd',grade:3}]},{militaryYears:{odd:2}})[1].students.length,1);
});
test('attendance is the first item in each matching sidebar group, with no standalone attendance group',()=>{
 const s=readFileSync(new URL('../public/app/app.js',import.meta.url),'utf8');for(const key of ["keys:['attendance-room','students'","keys:['attendance-club','clubs'","keys:['community-attendance',...bookKeys('community')]","keys:['attendance-scout',...bookKeys('scout')]"])assert.ok(s.includes(key));assert.ok(!s.includes("{label:'✅ เช็กชื่อ'"));
});

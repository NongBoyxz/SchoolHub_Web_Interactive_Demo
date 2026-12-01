import test from 'node:test';
import assert from 'node:assert/strict';
import {appendCollageFiles, MAX_COLLAGE_IMAGES} from '../public/app/activity-book.js';
const file=name=>({name});
const decode=async f=>{if(f.name==='broken')throw Error('invalid image');return {naturalWidth:1000,naturalHeight:800,name:f.name};};
test('separate selections append in order and preserve existing image and crop settings',async()=>{
 const photos=[];await appendCollageFiles(photos,[file('one')],decode);const first=photos[0];Object.assign(first,{zoom:2.5,x:.5,y:-.4});
 const result=await appendCollageFiles(photos,[file('two')],decode);
 assert.deepEqual(result,{added:1,skipped:0,errors:[]});assert.equal(photos[0],first);assert.deepEqual([first.zoom,first.x,first.y],[2.5,.5,-.4]);assert.deepEqual(photos.map(p=>p.name),['one','two']);
});
test('four files can be added at once; further files never replace existing photos',async()=>{
 const photos=[];const result=await appendCollageFiles(photos,['1','2','3','4','5'].map(file),decode);
 assert.equal(MAX_COLLAGE_IMAGES,4);assert.equal(result.added,4);assert.equal(result.skipped,1);
 const old=[...photos];assert.equal((await appendCollageFiles(photos,[file('six')],decode)).skipped,1);assert.deepEqual(photos,old);
});
test('invalid files do not consume slots or remove previous photos',async()=>{
 const photos=[];await appendCollageFiles(photos,[file('one')],decode);const old=photos[0];
 const result=await appendCollageFiles(photos,['broken','two','three','four','five'].map(file),decode);
 assert.equal(result.errors.length,1);assert.equal(result.added,3);assert.equal(result.skipped,1);assert.equal(photos[0],old);assert.deepEqual(photos.map(p=>p.name),['one','two','three','four']);
});
test('removing a photo releases a slot and leaves other crop settings intact',async()=>{
 const photos=[];await appendCollageFiles(photos,['one','two','three','four'].map(file),decode);const third=photos[2];third.zoom=3;photos.splice(1,1);await appendCollageFiles(photos,[file('five')],decode);assert.equal(photos[1],third);assert.equal(third.zoom,3);assert.deepEqual(photos.map(p=>p.name),['one','three','four','five']);
});

test('sidebar removes duplicate forms/reports group but retains CSV and other activity forms under students',async()=>{
 const {readFileSync}=await import('node:fs');const source=readFileSync(new URL('../public/app/app.js',import.meta.url),'utf8');
 const nav=source.slice(source.indexOf('const groups=['),source.indexOf('const tabs='));
 assert.doesNotMatch(nav,/แบบฟอร์มและรายงาน/);assert.match(nav,/นักเรียนและห้องเรียน[^\n]*'export','forms'/);
 const form=source.slice(source.indexOf('function renderForms()'),source.indexOf('const yearChoices='));
 assert.match(form,/kind='other'/);assert.doesNotMatch(form,/id="form-kind"/);assert.match(form,/SchoolHub_Attendance_2_69_Original\.xlsx/);
});

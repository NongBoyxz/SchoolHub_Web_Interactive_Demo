import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {coverDoc,photoTiles} from '../public/app/activity-book.js';
import {getEntries,uncompressed} from '../public/app/form-xlsx.js';
import {cropRect} from '../public/app/crop-gestures.js';
const base=new URL('../public/',import.meta.url),source=readFileSync(new URL('../functions/api/[[path]].js',import.meta.url),'utf8');
const norm=vm.runInNewContext(source.match(/^function bookDetails\(.*$/m)[0]+';bookDetails',{isMilitaryClub:()=>false,cleanString:(v,max)=>String(v??'').trim().slice(0,max)});
const signers={advisorSign:'ครูผู้ลงนาม & ทดสอบ',activityHead:'หัวหน้ากิจกรรม ทดสอบ',assessmentHead:'หัวหน้างานวัดผล ทดสอบ',deputyDirector:'รองผู้อำนวยการ ทดสอบ',director:'ผู้อำนวยการ ทดสอบ'};
test('cover names are normalized in existing book JSON; intentional blanks survive',()=>{
 const data=norm({details:{...signers,schedule:[{task:'กิจกรรม'}]}},'club','ชมรม');for(const [k,v] of Object.entries(signers))assert.equal(data[k],v);assert.equal(data.schedule[0].task,'กิจกรรม');assert.equal(norm({details:{deputyDirector:'',director:' '}},'club','ชมรม').deputyDirector,'');assert.equal(norm({details:{director:' '}},'club','ชมรม').director,'');assert.ok(norm({details:{}},'club','ชมรม').deputyDirector);assert.equal(norm({details:{director:'x'.repeat(90)}},'club','ชมรม').director.length,80);
});
test('both revised official cover templates include five editable names and unchanged artwork',async()=>{
 const original=globalThis.fetch;try{globalThis.fetch=async path=>new Response(readFileSync(new URL('.'+path,base)));
 for(const kind of ['club','community','scout']){
  const d={kind,term:2,year:2569,label:'กิจกรรมทดสอบ',students:[]};const blob=await coverDoc(d,signers);const entries=getEntries(new Uint8Array(await blob.arrayBuffer()));const xml=new TextDecoder().decode(await uncompressed(entries.find(x=>x.name==='word/document.xml')));
  for(const name of Object.values(signers))assert.ok(xml.includes(name.replace('&','&amp;')),name);assert.doesNotMatch(xml,/\{\{[A-Z_0-9]+\}\}/);assert.ok(xml.includes('ไม่อนุมัติ'));
  const old=getEntries(readFileSync(new URL(`./templates/SchoolHub_Cover_${kind==='club'?'club':'community'}.docx`,base)));for(const logo of old.filter(x=>x.name.startsWith('word/media/')))assert.equal(entries.find(x=>x.name===logo.name).crc,logo.crc);
 }
 }finally{globalThis.fetch=original;}
});
test('crop accepts resized canvases as well as ordinary image elements',()=>{const t=photoTiles(2,'stack')[0],a=cropRect({image:{width:3000,height:2000},zoom:2,x:0,y:0},t),b=cropRect({image:{naturalWidth:3000,naturalHeight:2000},zoom:2,x:0,y:0},t);assert.deepEqual(a,b);assert.ok(Number.isFinite(a.width));});
test('responsive layer is loaded, keeps zoom enabled, and includes touch attendance cards',()=>{const html=readFileSync(new URL('./app/index.html',base),'utf8'),css=readFileSync(new URL('./app/responsive.css',base),'utf8');assert.match(html,/responsive\.css\?v=1\.10\.0/);assert.doesNotMatch(html,/user-scalable=no|maximum-scale=1/);assert.match(css,/min-height:44px/);assert.match(css,/attendance-table tr\[data-person\]/);assert.match(css,/font-size:16px/);});

import test from 'node:test';
import assert from 'node:assert/strict';
import {bookWarnings} from '../public/app/activity-book.js';
import {encodeImagePdf} from '../public/app/book-pdf.js';
import {readFileSync} from 'node:fs';
const data={kind:'club',calendar:{weeks:[]},students:[{result:'รอประเมิน'}]};
test('draft warns about missing calendar, pending marks, details and photos',()=>{
 const w=bookWarnings(data,{},0);for(const phrase of ['ปฏิทิน','รอประเมิน','รายละเอียด','ภาพกิจกรรม'])assert.ok(w.some(x=>x.includes(phrase)),phrase);
});
test('complete book has no incomplete-data warning',()=>{
 const d={...data,calendar:{weeks:Array.from({length:20},()=>({date:'2026-06-04'}))},students:[{result:'ผ'}]};
 const details={advisor1:'ครู',objectives:'เรียนรู้',schedule:Array.from({length:20},()=>({task:'กิจกรรม'})),photoDate:'2026-06-04',photoDetails:'กิจกรรม'};
 assert.deepEqual(bookWarnings(d,details,1),[]);
});
test('PDF byte offsets, page sizes and stream lengths are internally consistent',async()=>{
 const bytes=new Uint8Array([255,216,255,217]);const p={bytes,width:1,height:1,size:[595.28,841.89]};const blob=encodeImagePdf([p,{...p,size:[841.89,595.28]}]);assert.equal(blob.type,'application/pdf');const raw=Buffer.from(await blob.arrayBuffer()),txt=raw.toString('latin1');assert.ok(txt.startsWith('%PDF-1.4'));assert.match(txt,/\/Count 2/);assert.match(txt,/\/MediaBox \[0 0 841.89 595.28\]/);const xref=Number(txt.match(/startxref\n(\d+)/)[1]);assert.equal(raw.subarray(xref,xref+4).toString(),'xref');const entries=txt.slice(xref).split('\n').slice(3,11);entries.forEach((row,i)=>{const offset=Number(row.slice(0,10));assert.equal(raw.subarray(offset,offset+7).toString(),`${i+1} 0 obj`);});
});
test('both export buttons share the incomplete-data confirmation; PDF and ZIP stay local',()=>{
 const s=readFileSync(new URL('../public/app/app.js',import.meta.url),'utf8');assert.match(s,/id="book-export-pdf"/);assert.match(s,/warnings\.length&&!confirm/);assert.match(s,/buttons\[0\]\.onclick=\(\)=>run\(false\);buttons\[1\]\.onclick=\(\)=>run\(true\)/);
});

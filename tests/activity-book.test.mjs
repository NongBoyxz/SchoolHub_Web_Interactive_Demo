import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coverDoc,photoTiles} from '../public/app/activity-book.js';
import {getEntries,uncompressed} from '../public/app/form-xlsx.js';
const base=new URL('../public/',import.meta.url);
test('v1.9 cover fills approved Word placeholders with totals and leaves original embedded images unchanged',async()=>{
 const before=globalThis.fetch;
 try{globalThis.fetch=async url=>new Response(readFileSync(new URL('.'+url,base)));const d={kind:'club',term:2,year:2569,label:'ชุมนุมตัวอย่าง',students:[{result:'ผ'},{result:'มผ'},{result:'รอประเมิน'}]};const result=await coverDoc(d,{activity:'ชื่อ & ตัวอย่าง',advisor1:'ครูหนึ่ง',objectives:'ข้อ 1\nข้อ 2'});const output=getEntries(new Uint8Array(await result.arrayBuffer())),source=getEntries(readFileSync(new URL('./templates/SchoolHub_Cover_club.docx',base)));const xml=new TextDecoder().decode(await uncompressed(output.find(e=>e.name==='word/document.xml')));assert.match(xml,/ชื่อ &amp; ตัวอย่าง/);assert.match(xml,/รอประเมิน 1 คน/);assert.match(xml,/ข้อ 1<\/w:t><w:br\/>/);assert.ok(!xml.includes('{{KIND}}'));for(const e of source.filter(e=>e.name.startsWith('word/media/')))assert.equal(output.find(x=>x.name===e.name).crc,e.crc);
 }finally{globalThis.fetch=before;}
});
test('v1.9 collage layout contains exactly 1–4 bounded frames with no overlaps',()=>{for(let n=1;n<=4;n++){const tiles=photoTiles(n);assert.equal(tiles.length,n);for(const [x,y,w,h] of tiles){assert.ok(x>=0&&y>=0&&x+w<=1200&&y+h<=900&&w>0&&h>0);}for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const [x,y,w,h]=tiles[i],[a,b,c,d]=tiles[j];assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y);}}});

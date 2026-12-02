import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deobfuscateOfficeFont} from '../public/app/book-pdf.js';
import {appendCollageFiles,photoTiles,MAX_SOURCE_BYTES} from '../public/app/activity-book.js';
import {getEntries,uncompressed} from '../public/app/form-xlsx.js';
test('existing Word font can be decoded without new font assets',async()=>{
 const files=getEntries(readFileSync(new URL('../public/templates/SchoolHub_Cover_club_v196.docx',import.meta.url)));
 const bytes=await uncompressed(files.find(e=>e.name==='word/fonts/font5.odttf'));
 const decoded=deobfuscateOfficeFont(bytes,'{9DB4A2C6-C099-47D4-9F9D-E47F8AC35EAE}');
 assert.deepEqual([...decoded.slice(0,4)],[0,1,0,0]);assert.deepEqual(deobfuscateOfficeFont(decoded,'{9DB4A2C6-C099-47D4-9F9D-E47F8AC35EAE}'),bytes);
});
test('append retains prior images, skips failures and enforces max four',async()=>{
 const original={image:{width:2000,height:1500},zoom:2,x:.2,y:0};const photos=[original];const result=await appendCollageFiles(photos,[{name:'a'},{name:'bad'},{name:'b'},{name:'c'},{name:'d'}],async f=>{if(f.name==='bad')throw Error('bad');return {width:2000,height:1500};});assert.equal(photos[0],original);assert.equal(photos.length,4);assert.equal(result.added,3);assert.equal(result.errors.length,1);assert.equal(result.skipped,1);assert.equal(MAX_SOURCE_BYTES,30*1024*1024);assert.equal(photoTiles(2,'stack')[1][1],452);
});

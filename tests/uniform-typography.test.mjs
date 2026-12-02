import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixedLines,fittedNameSize} from '../public/app/book-pdf.js';
const read=n=>readFileSync(new URL('../public/app/'+n,import.meta.url),'utf8');
test('fixed-size text wraps without changing requested font size',()=>{
 const ctx={font:'',measureText(v){return {width:Array.from(v).length*7};}};
 const text='abcdefghijklmnopqrstuvwxyz';const lines=fixedLines(ctx,text,42,14);
 assert.equal(lines.join(''),text);assert.ok(lines.every(v=>v.length<=6));assert.match(ctx.font,/14px/);
});
test('assessment name styles use shrink-to-fit; cover retains fixed typography',()=>{
 const s=read('form-xlsx.js');assert.match(s,/getAttribute\('val'\)==='14'/);assert.match(s,/setAttribute\('shrinkToFit','1'\)/);assert.match(s,/setAttribute\('wrapText','1'\)/);
 const p=read('book-pdf.js');assert.match(p,/fittedNameCell\(c,values\[j\],x,y,widths\[j\],h/);assert.match(p,/wrap\(c,printed\(person\),lineRight-lineLeft\+28,16\)/);
});
test('photo file picker has a separate associated label and hidden state',()=>{
 const s=read('activity-book.js'),css=read('responsive.css');assert.match(s,/for="\$\{pickerId\}"/);assert.match(s,/canvas.hidden=!draft.images.length/);assert.match(css,/input\.collage-native-picker/);assert.match(css,/min-height:0!important/);assert.match(css,/collage-actions/);
});

test('only overflowing names shrink and the full text fits',()=>{
 const c={font:'',measureText(v){return {width:v.length*parseFloat(this.font)*.5};}};
 assert.equal(fittedNameSize(c,'short',60),14);
 const long='a'.repeat(30),size=fittedNameSize(c,long,105);assert.equal(size,7);assert.ok(size<14);
 assert.equal(fittedNameSize(c,'',60),14);
});

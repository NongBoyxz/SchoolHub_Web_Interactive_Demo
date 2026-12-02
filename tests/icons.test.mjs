import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {icon,iconNames} from '../public/app/icons.js';
test('original monochrome SVG icons are unique, decorative and safe for unknown keys',()=>{
 assert.ok(iconNames.length>=30);assert.equal(new Set(iconNames.map(icon)).size,iconNames.length);
 for(const name of iconNames){const svg=icon(name);assert.match(svg,/stroke="currentColor"/);assert.match(svg,/aria-hidden="true"/);assert.doesNotMatch(svg,/<script|https?:|<image/);}
 assert.equal(icon('__proto__'),'');assert.equal(icon('<script>'),'');
});
test('UI source has no pictographic emoji and references the SVG module',()=>{
 for(const file of ['app.js','activity-book.js','photo-report.js']){const s=readFileSync(new URL('../public/app/'+file,import.meta.url),'utf8');assert.doesNotMatch(s,/\p{Extended_Pictographic}/u);assert.match(s,/import \{icon\}/);}
});

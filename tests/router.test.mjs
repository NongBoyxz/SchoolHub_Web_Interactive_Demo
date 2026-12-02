import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRoute,formatRoute,allowedRoute} from '../public/app/router.js';
import {readFileSync} from 'node:fs';
test('main menus and activity subpages have stable deep links',()=>{
 const tabs=['dashboard','students','rooms','import','archived','export','forms','attendance-room','clubs','club-transfer','club-import','attendance-club','community-attendance','attendance-scout','calendar','users','audit','photo-club','photo-community',...['club','community','scout'].flatMap(k=>['cover','schedule','assessment','photos','export'].map(p=>`book-${k}-${p}`))];
 const urls=tabs.map(tab=>formatRoute(tab));assert.equal(new Set(urls).size,tabs.length);for(const tab of tabs)assert.equal(parseRoute(formatRoute(tab)).tab,tab);
});
test('selected club, term, attendance date, overview room and filters round trip',()=>{
 for(const [tab,params] of [['book-club-cover',{target:'club-1',term:'2'}],['attendance-club',{target:'club-1',date:'2026-12-02',term:'1'}],['dashboard',{activity:'scout',year:'2569',term:'2',room:'room-5'}],['club-transfer',{room:'room-5',page:'2',unassigned:'1'}],['students',{room:'room-1',club:'club-1',page:'3'}],['calendar',{year:'2569',term:'1'}]])assert.deepEqual(parseRoute(formatRoute(tab,params)),{tab,params});
});
test('unsafe, unknown and private input never enters the canonical route',()=>{
 assert.equal(parseRoute('#/unknown').tab,'dashboard');assert.equal(parseRoute('#/constructor').tab,'dashboard');assert.equal(formatRoute('students',{q:'student name',password:'secret',room:'<script>',page:'-1'}),'#/students');assert.equal(formatRoute('attendance-club',{date:'2026-02-30',term:3}),'#/clubs/attendance');assert.equal(formatRoute('club-transfer',{club:'c1',unassigned:'1'}),'#/clubs/transfer?unassigned=1');
});
test('deep links never grant permissions',()=>{for(const tab of ['users','audit','calendar','archived','import','club-import'])assert.equal(allowedRoute(tab),'dashboard');assert.equal(allowedRoute('import',{studentImport:true}),'import');assert.equal(allowedRoute('users',{admin:true}),'users');assert.equal(allowedRoute('book-club-cover'),'book-club-cover');});
test('app connects browser history and login to router; detail close is user-specific',()=>{const s=readFileSync(new URL('../public/app/app.js',import.meta.url),'utf8');const d=readFileSync(new URL('../public/app/assessment-details.js',import.meta.url),'utf8');assert.match(s,/window\.addEventListener\('hashchange',restoreRoute\)/);assert.match(s,/state\.user=r\.user;applyRoute\(location\.hash\)/);assert.match(s,/state\.user=me\.user;applyRoute\(location\.hash\)/);assert.match(s,/history\[mode==='replace'\?'replaceState':'pushState'\]/);assert.match(s,/onUserClose:\(\)=>\{overviewSelection\.room='';syncRoute\(\);\}/);assert.match(d,/closeButton\.onclick=\(\)=>\{handle\.close\(\);onUserClose\?\.\(\);\}/);});

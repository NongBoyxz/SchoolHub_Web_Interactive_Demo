// Update only the outdated literal assertion from v1.9.9; leave other tests intact.
import {readFileSync,writeFileSync} from 'node:fs';
const path=new URL('../tests/api.test.mjs',import.meta.url);
const source=readFileSync(path,'utf8');
const updated=source.replace(/source\.includes\('⬇\uFE0F? ดาวน์โหลดใบเช็กชื่อ \(\.xlsx\)'\)/g,"source.includes('ดาวน์โหลดใบเช็กชื่อ (.xlsx)')");
if(updated!==source){writeFileSync(path,updated);console.log('Updated legacy icon assertion.');}else console.log('No legacy icon assertion found; no changes.');

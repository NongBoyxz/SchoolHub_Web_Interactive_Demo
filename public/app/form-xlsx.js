import {assessmentGroups} from './assessment-policy.js?v=1.10.0';
// SchoolHub v1.6: fill the official workbook *on-device* while retaining its XLSX styles,
// merges, print settings, worksheets, and relationships. No CDN or student data in assets.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8');
const XLSX='/templates/SchoolHub_Attendance_2_69_Original.xlsx';
const PAGE_ROWS=41;
const u16=(a,p)=>a[p]|(a[p+1]<<8);
const u32=(a,p)=>(a[p]|a[p+1]<<8|a[p+2]<<16|a[p+3]<<24)>>>0;
function p16(a,o,n){a[o]=n&255;a[o+1]=(n>>>8)&255;}
function p32(a,o,n){p16(a,o,n);p16(a,o+2,n>>>16);}
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function getEntries(bytes){
 if(bytes.length>10*1024*1024)throw Error('แบบฟอร์มต้นฉบับมีขนาดใหญ่เกินไป');
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(bytes,i)===0x06054b50){end=i;break;}
 if(end<0)throw Error('แบบฟอร์มต้นฉบับไม่ใช่ XLSX ที่ถูกต้อง');
 const count=u16(bytes,end+10),start=u32(bytes,end+16),entries=[];let p=start;
 if(count>3000)throw Error('รายการภายในแบบฟอร์มมีมากเกินไป');
 for(let i=0;i<count;i++){
  if(u32(bytes,p)!==0x02014b50)throw Error('แบบฟอร์ม XLSX เสียหาย');
  const flags=u16(bytes,p+8),method=u16(bytes,p+10),crc=u32(bytes,p+16),compressedSize=u32(bytes,p+20),plainSize=u32(bytes,p+24);
  const nameLen=u16(bytes,p+28),extra=u16(bytes,p+30),comment=u16(bytes,p+32),local=u32(bytes,p+42);
  const name=dec.decode(bytes.slice(p+46,p+46+nameLen));p+=46+nameLen+extra+comment;
  if(name.includes('..')||name.startsWith('/')||flags&1)throw Error('ไฟล์ XLSX มีรายการที่ไม่ปลอดภัย');
  if(method!==0&&method!==8)throw Error('XLSX มีรูปแบบบีบอัดที่ไม่รองรับ');
  if(local+30>bytes.length||u32(bytes,local)!==0x04034b50)throw Error('ส่วนข้อมูล XLSX เสียหาย');
  const pos=local+30+u16(bytes,local+26)+u16(bytes,local+28);
  if(pos+compressedSize>bytes.length||plainSize>15*1024*1024)throw Error('ขนาด XLSX ไม่ถูกต้อง');
  entries.push({name,method,crc,plainSize,packed:bytes.slice(pos,pos+compressedSize)});
 }
 return entries;
}
async function uncompressed(entry){
 if(!entry)throw Error('ไม่พบ Worksheet ในแบบฟอร์มต้นฉบับ');
 if(entry.method===0)return entry.packed;
 if(!globalThis.DecompressionStream)throw Error('เบราว์เซอร์นี้ยังไม่รองรับการสร้างแบบฟอร์ม XLSX');
 const raw=new Blob([entry.packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
 const out=new Uint8Array(await new Response(raw).arrayBuffer());
 if(out.length!==entry.plainSize)throw Error('ขนาดข้อมูล XLSX ไม่ตรง');
 return out;
}
// Produce a valid ZIP with reused deflated original members, preserving Office assets and styles.
// Modified XML is stored uncompressed; this avoids external ZIP libraries or servers.
function packageZip(entries){
 const sections=[],index=[];let offset=0;
 for(const e of entries){
  const name=enc.encode(e.name),flags=0x0800,packed=e.packed;
  const h=new Uint8Array(30+name.length);p32(h,0,0x04034b50);p16(h,4,20);p16(h,6,flags);p16(h,8,e.method);
  p32(h,14,e.crc);p32(h,18,packed.length);p32(h,22,e.plainSize);p16(h,26,name.length);h.set(name,30);
  sections.push(h,packed);
  const c=new Uint8Array(46+name.length);p32(c,0,0x02014b50);p16(c,4,20);p16(c,6,20);p16(c,8,flags);p16(c,10,e.method);
  p32(c,16,e.crc);p32(c,20,packed.length);p32(c,24,e.plainSize);p16(c,28,name.length);p32(c,42,offset);c.set(name,46);index.push(c);
  offset+=h.length+packed.length;
 }
 const indexLen=index.reduce((sum,x)=>sum+x.length,0),end=new Uint8Array(22);
 p32(end,0,0x06054b50);p16(end,8,entries.length);p16(end,10,entries.length);p32(end,12,indexLen);p32(end,16,offset);
 return new Blob([...sections,...index,end],{type:'application/zip'});
}
function updateEntry(entry,content){const bytes=enc.encode(content);return {...entry,method:0,crc:crc32(bytes),plainSize:bytes.length,packed:bytes};}
function patchCells(xml,updates,bookPage=null,nameStyles=null,noteStyle=null){
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)throw Error('แบบฟอร์มต้นฉบับมี XML ที่ไม่ถูกต้อง');
 const ns=doc.documentElement.namespaceURI,data=doc.getElementsByTagNameNS(ns,'sheetData')[0];
 if(!data)throw Error('ไม่พบข้อมูล Worksheet');
 const rows=new Map([...data.children].filter(x=>x.localName==='row').map(x=>[Number(x.getAttribute('r')),x]));
 const colNo=s=>{let v=0;for(const c of s)v=v*26+c.charCodeAt(0)-64;return v;};
 const lastRow=bookPage==='assessment'?Math.max(45,...Object.keys(updates).map(ref=>Number(ref.match(/\d+$/)?.[0])||0)):45;
 if(bookPage==='assessment'&&lastRow>45){
  // Reuse a normal student row's styles, but never copy its original content.
  const model=rows.get(44)||rows.get(45);
  for(let n=46;n<=lastRow;n++){
   const row=model?model.cloneNode(true):doc.createElementNS(ns,'row');row.setAttribute('r',String(n));
   for(const cell of [...row.children]){const col=(cell.getAttribute('r')||'').replace(/\d+/g,'');if(cell.localName!=='c'||!col||colNo(col)>34){cell.remove();continue;}cell.setAttribute('r',col+n);cell.removeAttribute('t');while(cell.firstChild)cell.removeChild(cell.firstChild);}
   const existing=rows.get(n);if(existing)data.replaceChild(row,existing);else data.insertBefore(row,[...data.children].find(r=>Number(r.getAttribute('r'))>n)||null);rows.set(n,row);
  }
  for(const merge of [...doc.getElementsByTagNameNS(ns,'mergeCell')]){const nums=merge.getAttribute('ref').match(/\d+/g)?.map(Number)||[];if(nums.length&&Math.max(...nums)>=46&&Math.min(...nums)<=lastRow){const parent=merge.parentNode;merge.remove();parent.setAttribute('count',String(parent.children.length));}}
  const dimension=doc.getElementsByTagNameNS(ns,'dimension')[0];if(dimension){const ref=dimension.getAttribute('ref')||'',m=/(\d+)$/.exec(ref);if(m&&Number(m[1])<lastRow)dimension.setAttribute('ref',ref.slice(0,-m[1].length)+lastRow);}
 }

 for(const [ref,value] of Object.entries(updates)){
  const match=/^([A-Z]+)(\d+)$/.exec(ref);if(!match)throw Error('พิกัดเซลล์ไม่ถูกต้อง');
  const rowNo=Number(match[2]);let row=rows.get(rowNo);
  if(!row){row=doc.createElementNS(ns,'row');row.setAttribute('r',String(rowNo));
   const next=[...rows].find(([r])=>r>rowNo)?.[1];data.insertBefore(row,next||null);rows.set(rowNo,row);}
  let cell=[...row.children].find(x=>x.localName==='c'&&x.getAttribute('r')===ref);
  if(!cell){cell=doc.createElementNS(ns,'c');cell.setAttribute('r',ref);
   const targetCol=colNo(match[1]);const next=[...row.children].find(x=>x.localName==='c'&&colNo((x.getAttribute('r')||'').replace(/\d+/g,''))>targetCol);
   row.insertBefore(cell,next||null);
  }
  while(cell.firstChild)cell.removeChild(cell.firstChild);
  if(value===null||String(value)===''){cell.removeAttribute('t');continue;}
  cell.setAttribute('t','inlineStr');const is=doc.createElementNS(ns,'is'),t=doc.createElementNS(ns,'t');
  t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=String(value);
  is.appendChild(t);cell.appendChild(is);
 }
 if(bookPage){
   // Original club sheet has week 20 vertically merged as an exam week; make it
   // a normal week column so all twenty marks remain visible under the new policy.
   if(bookPage==='assessment')for(const merge of [...doc.getElementsByTagNameNS(ns,'mergeCell')]){
    const ref=merge.getAttribute('ref'),parent=merge.parentNode;
    if(ref==='Z5:Z45'){merge.remove();parent.setAttribute('count',String(parent.children.length));}
    if(ref==='D2:E4'){merge.setAttribute('ref','D2:D4');const e=merge.cloneNode();e.setAttribute('ref','E2:E4');parent.append(e);parent.setAttribute('count',String(parent.children.length));}
   }
   for(const tag of ['rowBreaks','colBreaks'])for(const br of [...doc.getElementsByTagNameNS(ns,tag)])br.remove();
   const root=doc.documentElement;
   if(bookPage==='assessment'){
    for(const c of doc.getElementsByTagNameNS(ns,'c')){const ref=c.getAttribute('r')||'',m=/^([A-Z]+)(\d+)$/.exec(ref);if(!m)continue;const col=colNo(m[1]),row=Number(m[2]);if(row===4&&col>=7&&col<=26)c.setAttribute('s','6');if(row>=5&&row<=lastRow&&col>=7&&col<=26)c.setAttribute('s','7');}
    for(const col of doc.getElementsByTagNameNS(ns,'col')){const min=Number(col.getAttribute('min')),max=Number(col.getAttribute('max'));if(min===2)col.setAttribute('width','4');if(min===3)col.setAttribute('width','9');if(min===4)col.setAttribute('width','24');if(min===5)col.setAttribute('width','23');if(min===6)col.setAttribute('width','6');if(min>=7&&max<=26)col.setAttribute('width','3.2');if(min===27)col.setAttribute('width','10');if(min>=28&&max<=32)col.setAttribute('width','3.2');if(min===33)col.setAttribute('width','8');if(min===34)col.setAttribute('width','11');}
    // Every name cell starts at 14 pt; Excel/Calc may shrink overflowing names only.
    if(nameStyles)for(let n=5;n<=lastRow;n++){
     const row=rows.get(n);if(!row)continue;
     for(const col of ['D','E']){const cell=[...row.children].find(c=>c.getAttribute('r')===col+n);if(cell){const id=Number(cell.getAttribute('s')||0);cell.setAttribute('s',String(nameStyles[id]??nameStyles[0]));}}
     if(noteStyle!==null&&updates['AH'+n]){const noteCell=[...row.children].find(c=>c.getAttribute('r')==='AH'+n);if(noteCell)noteCell.setAttribute('s',String(noteStyle));}
     if(updates['D'+n]||updates['E'+n]){row.setAttribute('ht',String(Math.max(Number(row.getAttribute('ht')||0),18,Math.ceil(String(updates['AH'+n]||'').length/10)*15)));row.setAttribute('customHeight','1');}
    }
    const dateRow=rows.get(4);if(dateRow){dateRow.setAttribute('ht','66');dateRow.setAttribute('customHeight','1');}
   }else{
    const cols=doc.getElementsByTagNameNS(ns,'cols')[0];
    if(cols){for(const c of [2,6]){let col=[...cols.children].find(x=>Number(x.getAttribute('min'))===c&&Number(x.getAttribute('max'))===c);if(!col){col=doc.createElementNS(ns,'col');col.setAttribute('min',String(c));col.setAttribute('max',String(c));cols.insertBefore(col,[...cols.children].find(x=>Number(x.getAttribute('min'))>c)||null);}col.setAttribute('width',c===2?'11':'18');col.setAttribute('customWidth','1');}}
    for(let i=7;i<=26;i++){const row=rows.get(i);if(row){const task=String(updates['D'+i]||''),note=String(updates['F'+i]||'');const lines=Math.max(1,Math.ceil(task.length/31),Math.ceil(note.length/15));row.setAttribute('ht',String(Math.max(21,lines*15)));row.setAttribute('customHeight','1');}}
   }
   let print=doc.getElementsByTagNameNS(ns,'printOptions')[0];if(!print){print=doc.createElementNS(ns,'printOptions');const margins=doc.getElementsByTagNameNS(ns,'pageMargins')[0];root.insertBefore(print,margins||null);}print.setAttribute('horizontalCentered','1');
   const margins=doc.getElementsByTagNameNS(ns,'pageMargins')[0];if(margins){margins.setAttribute('left','0.28');margins.setAttribute('right','0.28');margins.setAttribute('top','0.35');margins.setAttribute('bottom','0.35');}
   const sheetPr=doc.getElementsByTagNameNS(ns,'sheetPr')[0]||root.insertBefore(doc.createElementNS(ns,'sheetPr'),root.firstChild);
   let setupPr=sheetPr.getElementsByTagNameNS(ns,'pageSetUpPr')[0];if(!setupPr){setupPr=doc.createElementNS(ns,'pageSetUpPr');sheetPr.append(setupPr);}setupPr.setAttribute('fitToPage','1');
   let setup=doc.getElementsByTagNameNS(ns,'pageSetup')[0];if(!setup){setup=doc.createElementNS(ns,'pageSetup');const margins=doc.getElementsByTagNameNS(ns,'pageMargins')[0];root.insertBefore(setup,margins?.nextSibling||null);}
   setup.setAttribute('paperSize','9');setup.setAttribute('orientation',bookPage==='assessment'?'landscape':'portrait');setup.setAttribute('fitToWidth','1');setup.setAttribute('fitToHeight','1');setup.removeAttribute('scale');setup.removeAttribute('horizontalDpi');setup.removeAttribute('verticalDpi');setup.removeAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 }
 return new XMLSerializer().serializeToString(doc);
}
function dateLabel(iso){const [year,month,day]=iso.split('-').map(Number);return `${String(day).padStart(2,'0')}/${String(month).padStart(2,'0')}/${year+543}`;}
function shortThaiDate(iso){const [y,m,d]=iso.split('-').map(Number);return `${d}-${['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][m-1]}-${String(y+543).slice(-2)}`;}
function datePlus(start,days){const d=new Date(start+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
function statusAbbr(status){return ({'มา':'ม','สาย':'ส','ลา':'ล','ขาด':'ข'})[status]||'';}
function column(n){let result='';while(n){n--;result=String.fromCharCode(65+(n%26))+result;n=Math.floor(n/26);}return result;}
function cleanName(name){return String(name||'').replace(/[\\/:*?"<>|]/g,'_').slice(0,55);}
// Strip unrelated worksheets from the downloaded workbook, including workbook
// tabs, relationships and content-type declarations. Source template stays intact.
// Club/other = sheets 2,3; community service = sheets 4,5. No mixed form.
async function keepOnlyActivitySheets(archive,kind,only=null,printRows=45){
 const keptNumbers=only?[only]:kind==='community'?[4,5]:[2,3],kept=new Set(keptNumbers);
 const keptIds=new Set(keptNumbers.map(n=>'rId'+n));
 const workbooks=new Set(['xl/workbook.xml','xl/_rels/workbook.xml.rels','[Content_Types].xml']);
 const output=[];
 for(const entry of archive){
  const sheet=/^xl\/worksheets\/sheet([1-6])\.xml$/.exec(entry.name);
  const relationship=/^xl\/worksheets\/_rels\/sheet([1-6])\.xml\.rels$/.exec(entry.name);
  if((sheet&&!kept.has(Number(sheet[1])))||(relationship&&!kept.has(Number(relationship[1]))))continue;
  // Printer setting of sheet 2 is not needed for the community-only workbook.
  if(kind==='community'&&entry.name.startsWith('xl/printerSettings/'))continue;
  if(!workbooks.has(entry.name)){output.push(entry);continue;}
  const doc=new DOMParser().parseFromString(dec.decode(await uncompressed(entry)),'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('ไม่สามารถแยก Worksheet ของแบบฟอร์มได้');
  if(entry.name==='xl/workbook.xml'){
   const sheets=[...doc.getElementsByTagNameNS(doc.documentElement.namespaceURI,'sheet')];
   for(const node of sheets){
    const id=node.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
    if(!keptIds.has(id))node.parentNode.removeChild(node);
    else if(kind==='other'||kind==='room')node.setAttribute('name',id==='rId2'?(kind==='room'?'เช็กชื่อตามห้อง':'เช็กชื่อกิจกรรมอื่น'):(kind==='room'?'ตารางกิจกรรมตามห้อง':'ตารางกิจกรรมอื่น'));
   }
   // The source workbook may have an active tab that has just been removed.
   for(const view of doc.getElementsByTagNameNS(doc.documentElement.namespaceURI,'workbookView')){view.setAttribute('activeTab','0');view.setAttribute('firstSheet','0');}
   {const ns=doc.documentElement.namespaceURI;let names=doc.getElementsByTagNameNS(ns,'definedNames')[0];if(names)names.remove();names=doc.createElementNS(ns,'definedNames');const calc=doc.getElementsByTagNameNS(ns,'calcPr')[0];doc.documentElement.insertBefore(names,calc||null);[...doc.getElementsByTagNameNS(ns,'sheet')].forEach((sheet,i)=>{const name=doc.createElementNS(ns,'definedName');name.setAttribute('name','_xlnm.Print_Area');name.setAttribute('localSheetId',String(i));const id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');name.textContent=`'${sheet.getAttribute('name').replaceAll("'","''")}'!${['rId2','rId5'].includes(id)?`$B$1:$AH$${printRows}`:'$B$2:$F$26'}`;names.append(name);});}

  } else if(entry.name==='xl/_rels/workbook.xml.rels'){
   const rels=[...doc.documentElement.children];
   for(const node of rels){
    const type=node.getAttribute('Type')||'';
    if(type.endsWith('/worksheet')&&!keptIds.has(node.getAttribute('Id')))node.parentNode.removeChild(node);
   }
  } else if(entry.name==='[Content_Types].xml'){
   for(const node of [...doc.documentElement.children]){
    const part=/^\/xl\/worksheets\/sheet([1-6])\.xml$/.exec(node.getAttribute('PartName')||'');
    if(part&&!kept.has(Number(part[1])))node.parentNode.removeChild(node);
   }
  }
  output.push(updateEntry(entry,new XMLSerializer().serializeToString(doc)));
 }
 return output;
}
async function buildSingle(archive,opts,page,index,total){
 const {kind,term,year,activity,startDate,students,sessions,book=null}=opts;
 const mappings={};for(const x of archive){if(/^xl\/worksheets\/sheet[1-5]\.xml$/.test(x.name))mappings[x.name]=x;}
 if(Object.keys(mappings).length!==5)throw Error('แบบฟอร์มต้นฉบับมี Worksheet ไม่ครบ');
 const attendance=kind==='community'?5:2,schedule=kind==='community'?4:3;
 const changes={};for(let n=1;n<=5;n++)changes['xl/worksheets/sheet'+n+'.xml']={};
 const communityTitle=`แบบประเมินการจัดกิจกรรมบำเพ็ญประโยชน์ฯ ภาคเรียนที่ ${term} ปีการศึกษา ${year}`;
 const clubTitle=`แบบประเมินการจัดกิจกรรม${kind==='other'||kind==='room'?activity:'ชุมนุม'} ภาคเรียนที่ ${term} ปีการศึกษา ${year}`;
 changes['xl/worksheets/sheet2.xml'].B1=clubTitle;
 changes['xl/worksheets/sheet5.xml'].B1=communityTitle;
 changes['xl/worksheets/sheet3.xml'].B2=`ตารางการจัดกิจกรรม${kind==='other'||kind==='room'?activity:'ชุมนุม'} ${kind==='club'||kind==='other'||kind==='room'?activity:''}`;
 changes['xl/worksheets/sheet4.xml'].B2='ตารางการจัดกิจกรรมบำเพ็ญประโยชน์ฯ';
 for(const n of [3,4]){
   changes[`xl/worksheets/sheet${n}.xml`].B3=`ภาคเรียนที่ ${term} ปีการศึกษา ${year}`;
 }
 changes['xl/worksheets/sheet1.xml'].B8=`เอกสารแบบฟอร์มปีการศึกษา ${year} ภาคเรียน ${term}`;
 changes['xl/worksheets/sheet1.xml'].B9='ตรวจสอบรายชื่อ วันที่ และผลการเข้าร่วมก่อนใช้งาน';
 changes['xl/worksheets/sheet1.xml'].B10='วันที่ที่ยังไม่เช็กชื่อจะปล่อยว่างไว้ ไม่ถือเป็นการขาดเรียน';
 changes['xl/worksheets/sheet2.xml'].AJ5=null; // Do not carry over the fixed opening date from the supplied original.
 const chosen=changes[`xl/worksheets/sheet${attendance}.xml`];
 const titleSuffix=`${kind==='other'?'':` • ${activity||'แบบฟอร์ม'}`}${total>1?` (หน้า ${index+1}/${total})`:''}`;
 chosen.B1=(attendance===5?communityTitle:clubTitle)+titleSuffix+(book?.groupLabel?' '+book.groupLabel:'');
 chosen.D2='คำนำหน้าและชื่อ';chosen.E2='นามสกุล';
 if(book){chosen.B1=`แบบประเมินการจัดกิจกรรม${book.label} ${activity} ภาคเรียนที่ ${term} ปีการศึกษา ${year}${book.groupLabel?' '+book.groupLabel:''}${total>1?' (หน้า '+(index+1)+'/'+total+')':''}`;changes[`xl/worksheets/sheet${schedule}.xml`].B2=`ตารางการจัดกิจกรรม${book.label} ${activity}`;}
 const dates=[];
 if(book){dates.push(...book.calendar.map(w=>w?.date||null));}
 else if(startDate){for(let n=0;n<20;n++)dates.push(datePlus(startDate,n*7));}
 else {for(const s of sessions.slice(0,20))dates.push(s.date);}
 for(const n of [2,5]){
  const a=changes[`xl/worksheets/sheet${n}.xml`];
  // The supplied original includes fixed dates from term 2/2569. Blank any unsupplied dates.
  for(let i=0;i<20;i++)a[`${column(7+i)}4`]=dates[i]?(book?dateLabel(dates[i]).slice(0,6)+dateLabel(dates[i]).slice(-2):dateLabel(dates[i])):null;
  for(let row=5;row<=Math.max(45,book&&n===attendance?page.length+4:45);row++)for(const col of ['C','D','E','F',...Array.from({length:20},(_,i)=>column(i+7)),'AA','AB','AC','AD','AE','AF','AG','AH',...(book?['B']:[])])a[`${col}${row}`]=null;
 }
 for(const n of [3,4]){
  const a=changes[`xl/worksheets/sheet${n}.xml`];
  for(let i=0;i<20;i++){a[`C${i+7}`]=dates[i]?(book?shortThaiDate(dates[i]):dateLabel(dates[i])):null;if(book){a[`D${i+7}`]=book.schedule[i]?.task||'';a[`F${i+7}`]=book.schedule[i]?.note||book.calendar[i]?.note||'';}}if(book)a.B4='สถานที่การจัดกิจกรรม '+book.place;
 }
 const marks=new Map(sessions.map(s=>[s.date,new Map((s.marks||[]).map(m=>[m.student_id,m.status]))]));
 for(let i=0;i<page.length;i++){
  const s=page[i],row=i+5;
  chosen[`B${row}`]=kind==='community'||kind==='room'?(s.roll_no??null):(index*PAGE_ROWS+i+1);
  chosen[`C${row}`]=String(s.student_no??'');
  chosen[`D${row}`]=[s.prefix,s.first_name].filter(Boolean).join(' ').trim();chosen[`E${row}`]=s.last_name||'';
  chosen[`F${row}`]=`ม.${s.grade}/${s.room_no}`;
  let attended=0;
  for(let w=0;w<Math.min(20,dates.length);w++){
    const st=book?s.statuses?.[w]:marks.get(dates[w])?.get(s.id);
    const code=book?((st==='มา'||st==='สาย')?'/':st?'0':''):statusAbbr(st);
    if(code){chosen[`${column(7+w)}${row}`]=code;if(st==='มา'||st==='สาย')attended++;}
  }
  if(book){chosen[`AA${row}`]=s.recorded>0?s.attended:null;chosen[`AG${row}`]=s.result==='รอประเมิน'?'':s.result;chosen[`AH${row}`]=s.assessment_note||(s.result==='มผ'?s.assessment_reason||'':s.result==='รอประเมิน'?'รอประเมิน':'');}else if(kind==='community'&&attended)chosen[`AA${row}`]=attended;
 }
 if(!book&&kind==='community')chosen.AJ6='ม=มา ส=สาย ล=ลา ข=ขาด (ช่องว่าง=ยังไม่ระบุ)';
 else if(!book) changes['xl/worksheets/sheet2.xml'].AJ6='ช่องว่าง = ยังไม่มีข้อมูลเช็กชื่อ';
 const result=[];
 // Clone all cell styles once, preserving borders/fills; use the regular TH SarabunPSK 14pt font from the original workbook.
 const styleEntry=archive.find(e=>e.name==='xl/styles.xml');if(!styleEntry)throw Error('ไม่พบรูปแบบเซลล์ในแม่แบบ');
 const styleDoc=new DOMParser().parseFromString(dec.decode(await uncompressed(styleEntry)),'application/xml'),ns=styleDoc.documentElement.namespaceURI,styles=styleDoc.getElementsByTagNameNS(ns,'cellXfs')[0],fonts=styleDoc.getElementsByTagNameNS(ns,'fonts')[0];
 const fontId=[...fonts.children].findIndex(f=>f.getElementsByTagNameNS(ns,'name')[0]?.getAttribute('val')==='TH SarabunPSK'&&f.getElementsByTagNameNS(ns,'sz')[0]?.getAttribute('val')==='14'&&!f.getElementsByTagNameNS(ns,'b').length&&!f.getElementsByTagNameNS(ns,'i').length);
 if(fontId<0)throw Error('ไม่พบฟอนต์รายชื่อ 14 pt ในแม่แบบ');
 if(book)for(const i of [49,50,51,55,56]){const style=styles.children[i];if(!style)continue;let align=style.getElementsByTagNameNS(ns,'alignment')[0];if(!align){align=styleDoc.createElementNS(ns,'alignment');style.append(align);}align.setAttribute('wrapText','1');align.setAttribute('vertical','center');style.setAttribute('applyAlignment','1');}
 const nameStyles=[...styles.children].map(style=>{const clone=style.cloneNode(true);clone.setAttribute('fontId',String(fontId));clone.setAttribute('applyFont','1');clone.setAttribute('applyAlignment','1');let align=clone.getElementsByTagNameNS(ns,'alignment')[0];if(!align){align=styleDoc.createElementNS(ns,'alignment');clone.insertBefore(align,clone.firstChild);}align.setAttribute('horizontal','left');align.setAttribute('vertical','center');align.setAttribute('wrapText','0');align.setAttribute('shrinkToFit','1');align.removeAttribute('textRotation');align.removeAttribute('indent');const id=styles.children.length;styles.append(clone);return id;});const noteClone=styles.children[7].cloneNode(true);noteClone.setAttribute('fontId',String(fontId));noteClone.setAttribute('applyFont','1');noteClone.setAttribute('applyAlignment','1');let noteAlign=noteClone.getElementsByTagNameNS(ns,'alignment')[0];if(!noteAlign){noteAlign=styleDoc.createElementNS(ns,'alignment');noteClone.append(noteAlign);}noteAlign.setAttribute('wrapText','1');noteAlign.setAttribute('shrinkToFit','0');noteAlign.setAttribute('vertical','center');noteAlign.removeAttribute('textRotation');const noteStyle=styles.children.length;styles.append(noteClone);styles.setAttribute('count',String(styles.children.length));
 for(const entry of archive){
  if(entry.name==='xl/styles.xml'){result.push(updateEntry(entry,new XMLSerializer().serializeToString(styleDoc)));continue;}
  const edits=changes[entry.name];if(!edits){result.push(entry);continue;}
  const text=dec.decode(await uncompressed(entry));result.push(updateEntry(entry,patchCells(text,edits,entry.name===`xl/worksheets/sheet${attendance}.xml`?'assessment':entry.name===`xl/worksheets/sheet${schedule}.xml`?'schedule':null,nameStyles,noteStyle)));
 }
 return packageZip(await keepOnlyActivitySheets(result,kind,book?.only||null,book?Math.max(24,page.length+4):45));
}
export async function buildActivityForms(options){
 const {kind,term,year,activity,startDate,students=[],sessions=[],sessionCount=0}=options;
 if(!['club','community','other','room'].includes(kind)||![1,2].includes(Number(term))||!Number.isInteger(Number(year))||year<2500||year>2700)throw Error('ประเภทกิจกรรม ปี หรือภาคเรียนไม่ถูกต้อง');
 if(startDate&&!/^\d{4}-\d{2}-\d{2}$/.test(startDate))throw Error('วันที่เริ่มกิจกรรมไม่ถูกต้อง');
 if(students.length>2000)throw Error('รายชื่อมากเกินขีดจำกัด');
 const r=await fetch(XLSX,{credentials:'same-origin',cache:'no-store'});
 if(!r.ok)throw Error('ไม่พบไฟล์แบบฟอร์ม Excel ต้นฉบับ');
 const archive=getEntries(new Uint8Array(await r.arrayBuffer()));
 const total=Math.max(1,Math.ceil(students.length/PAGE_ROWS)),outputs=[];
 for(let index=0;index<total;index++){
  const page=students.slice(index*PAGE_ROWS,(index+1)*PAGE_ROWS);
  outputs.push({name:`SchoolHub_${kind}_${year}_T${term}_page${index+1}.xlsx`,packed:new Uint8Array(await buildSingle(archive,options,page,index,total).then(x=>x.arrayBuffer()))});
 }
 let blob,filename;
 if(total===1){blob=new Blob([outputs[0].packed],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});filename=outputs[0].name;}
 else{
  const files=outputs.map(o=>({name:o.name,method:0,crc:crc32(o.packed),plainSize:o.packed.length,packed:o.packed}));
  files.push({name:'README.txt',method:0,...(()=>{const bytes=enc.encode(`SchoolHub ${year} semester ${term}. ${total} workbook pages. Each page contains up to ${PAGE_ROWS} students; no students omitted. Student data is confidential.`);return {packed:bytes,plainSize:bytes.length,crc:crc32(bytes)};})()});
  blob=packageZip(files);filename=`SchoolHub_${kind}_${year}_T${term}_${total}_pages.zip`;
 }
 const note=kind==='other'?'เติมเฉพาะทะเบียนนักเรียน':sessionCount>20?'มีบันทึกเกิน 20 วัน: ฟอร์มใส่เฉพาะ 20 วันแรก กรุณาตรวจข้อมูลที่เหลือ':'เติมผลเช็กชื่อเฉพาะวันที่มีบันทึกจริง';
 return {blob,filename,pages:total,note};
}
// Shared ZIP primitives for the offline Word photo-report generator.
export {getEntries,packageZip,updateEntry,uncompressed,crc32};

export async function buildBookWorkbooks(data,details,label,part='all'){
 const kind=data.kind==='community'||data.kind==='scout'?'community':'club';
 // Missing calendar is valid for a draft export; do not invent dates or results.
 const r=await fetch(XLSX,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('ไม่พบต้นฉบับ Excel');
 const archive=getEntries(new Uint8Array(await r.arrayBuffer())),files=[],students=data.students;
 const opts={kind,term:data.term,year:data.year,activity:details.activity||data.label,students,sessions:[],book:{calendar:data.calendar?.weeks||[],schedule:details.schedule||[],place:details.place||'โรงเรียนเทพศาลาประชาสรรค์',label}};
 const schedule=kind==='community'?4:3,assessment=kind==='community'?5:2;
 if(part!=='assessment')files.push({name:'02_schedule.xlsx',blob:await buildSingle(archive,{...opts,book:{...opts.book,only:schedule}},[],0,1)});
 if(part!=='schedule'){
  const groups=assessmentGroups(data,details);let seq=0;
  for(const group of groups){seq++;files.push({name:`03_assessment_${String(seq).padStart(3,'0')}.xlsx`,blob:await buildSingle(archive,{...opts,book:{...opts.book,only:assessment,groupLabel:group.label}},group.students,0,1)});}
 }
 return files;
}

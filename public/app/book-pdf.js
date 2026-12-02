// SchoolHub v1.10.0: local, image-based PDF. Uses the existing official template font at runtime; no external service.
import {assessmentGroups} from './assessment-policy.js?v=1.10.0';
import {getEntries,uncompressed} from './form-xlsx.js?v=1.10.0';
const A4=[595.28,841.89],LAND=[841.89,595.28],SCALE=3;
const FALLBACK_FONT='"TH Sarabun New", "Sarabun", "Noto Sans Thai", "Noto Sans Thai Looped", "Tahoma", sans-serif';
const enc=new TextEncoder(),labels={club:'ชุมนุม',community:'บำเพ็ญประโยชน์',scout:'ลูกเสือ'};
const period=d=>`ภาคเรียนที่ ${d.term} ปีการศึกษา ${d.year}`;
const school='โรงเรียนเทพศาลาประชาสรรค์';
const date=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?`${m[3]}/${m[2]}/${+m[1]+543}`:String(s||'');};
const name=s=>[s.prefix,s.first_name].filter(Boolean).join(' ');
function font(c,size,bold=false){c.font=`${bold?'bold ':''}${size}px "SchoolHub Document", ${FALLBACK_FONT}`;}
let fontReady;
export function deobfuscateOfficeFont(bytes,key){const out=new Uint8Array(bytes),k=key.replace(/[^0-9a-f]/gi,'');if(k.length!==32||out.length<32)throw Error('ฟอนต์แม่แบบไม่ถูกต้อง');const mask=Uint8Array.from(k.match(/../g),v=>parseInt(v,16)).reverse();for(let i=0;i<32;i++)out[i]^=mask[i%16];return out;}
async function loadDocumentFont(){
 if(!fontReady)fontReady=(async()=>{
  const r=await fetch('/templates/SchoolHub_Cover_club_v196.docx');if(!r.ok)throw Error('ไม่พบแม่แบบฟอนต์');
  const files=getEntries(new Uint8Array(await r.arrayBuffer())),read=async n=>{const e=files.find(f=>f.name===n);if(!e)throw Error('ไม่พบ '+n);return uncompressed(e);};
  const parse=async n=>new DOMParser().parseFromString(new TextDecoder().decode(await read(n)),'application/xml');
  const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main',rns='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const table=await parse('word/fontTable.xml'),rels=await parse('word/_rels/fontTable.xml.rels');
  const font=[...table.getElementsByTagNameNS(w,'font')].find(e=>e.getAttributeNS(w,'name')==='TH SarabunPSK');if(!font)throw Error('ไม่พบ TH SarabunPSK');
  const faces=await Promise.all(['Regular','Bold'].map(async (type,i)=>{const e=font.getElementsByTagNameNS(w,'embed'+type)[0],id=e?.getAttributeNS(rns,'id');const rel=[...rels.getElementsByTagNameNS('*','Relationship')].find(e=>e.getAttribute('Id')===id);if(!rel)throw Error('ไม่พบไฟล์ฟอนต์');const path=rel.getAttribute('Target');if(!/^fonts\/[a-zA-Z0-9_.-]+$/.test(path))throw Error('ตำแหน่งฟอนต์ไม่ถูกต้อง');const bytes=deobfuscateOfficeFont(await read('word/'+path),e.getAttributeNS(w,'fontKey'));return new FontFace('SchoolHub Document',bytes.buffer,{weight:i?'700':'400'}).load();}));faces.forEach(f=>document.fonts.add(f));
 })().catch(e=>{fontReady=null;throw Error('โหลดฟอนต์เอกสารไม่สำเร็จ: '+e.message+' • กรุณาลองใหม่หรือดาวน์โหลด ZIP');});return fontReady;
}
function txt(c,t,x,y,{size=13,bold=false,align='left',max=Infinity}={}){t=String(t??'');font(c,size,bold);const w=c.measureText(t).width;if(w>max&&w>0)font(c,size*max/w,bold);c.textAlign=align;c.textBaseline='middle';c.fillStyle='#111';c.fillText(t,x,y);}
function line(c,x,y,X,Y){c.strokeStyle='#222';c.lineWidth=.55;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
function box(c,x,y,w,h,fill){if(fill){c.fillStyle=fill;c.fillRect(x,y,w,h);}c.strokeStyle='#222';c.lineWidth=.55;c.strokeRect(x,y,w,h);}
const segments=s=>globalThis.Intl?.Segmenter?[...new Intl.Segmenter('th',{granularity:'grapheme'}).segment(s)].map(x=>x.segment):Array.from(s);
function wrap(c,value,width,size=12){font(c,size);const out=[];for(const paragraph of String(value??'').split(/\r?\n/)){let str='';for(const g of segments(paragraph)){if(str&&c.measureText(str+g).width>width){out.push(str);str=g;}else str+=g;}out.push(str);}return out;}
function multi(c,value,x,y,width,size=13,leading=19){const lines=wrap(c,value,width,size);for(let i=0;i<lines.length;i++)txt(c,lines[i],x,y+i*leading,{size});return lines.length*leading;}
function fitMulti(c,value,x,y,width,height,size=12){let lines=wrap(c,value,width,size);while(lines.length*size*1.2>height&&size>0.5){size*=0.9;lines=wrap(c,value,width,size);}lines.forEach((v,i)=>txt(c,v,x,y+i*size*1.2,{size}));}
// Fixed typography: wrap text instead of reducing its point size for individual names.
export function fixedLines(c,value,width,size=16){return wrap(c,value,width,size);}
function fixedText(c,value,x,y,width,size=16,align='left',leading=size*1.15,bold=false){
 font(c,size,bold);const lines=wrap(c,value,width,size);lines.forEach((v,i)=>txt(c,v,x,y+i*leading,{size,align,bold}));return lines.length*leading;
}
// Keep 14 pt for names that fit; reduce only the two name cells that overflow.
export function fittedNameSize(c,value,width,size=14){
 font(c,size);const measured=c.measureText(String(value??'')).width;
 return measured>width&&width>0?size*width/measured:size;
}
function fittedNameCell(c,value,x,y,w,h){
 box(c,x,y,w,h);const size=fittedNameSize(c,value,w-6,14);
 txt(c,value,x+3,y+h/2,{size,align:'left'});
}
function fixedCell(c,value,x,y,w,h,size=14,align='center'){
 box(c,x,y,w,h);const lines=wrap(c,value,w-6,size),leading=size*1.12;
 lines.forEach((v,i)=>txt(c,v,align==='left'?x+3:x+w/2,y+h/2+(i-(lines.length-1)/2)*leading,{size,align}));
}
function makePage(size=A4){const canvas=document.createElement('canvas');canvas.width=Math.round(size[0]*SCALE);canvas.height=Math.round(size[1]*SCALE);const c=canvas.getContext('2d',{alpha:false});c.scale(canvas.width/size[0],canvas.height/size[1]);c.fillStyle='#fff';c.fillRect(0,0,...size);return {canvas,c,size};}
function jpeg(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('สร้างหน้า PDF ไม่สำเร็จ')),'image/jpeg',.95));}
async function appendPage(pages,p){const bytes=new Uint8Array(await (await jpeg(p.canvas)).arrayBuffer());pages.push({bytes,width:p.canvas.width,height:p.canvas.height,size:p.size});p.canvas.width=p.canvas.height=1;}
async function decodeBitmap(blob){
 if(globalThis.createImageBitmap){try{return await createImageBitmap(blob);}catch{}}
 const url=URL.createObjectURL(blob);try{return await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('ไม่สามารถเปิดภาพสำหรับ PDF'));im.src=url;});}finally{URL.revokeObjectURL(url);}
}
async function loadLogos(kind){
 const response=await fetch(`/templates/SchoolHub_Cover_${kind==='club'?'club':'community'}.docx`);
 if(!response.ok)throw Error('ไม่พบต้นฉบับหน้าปก');
 const entries=getEntries(new Uint8Array(await response.arrayBuffer()));
 const media=name=>entries.find(x=>x.name===`word/media/${name}`);
 const crest=media('image1.png'),world=media('image2.png');
 if(!crest||!world)throw Error('ไม่พบโลโก้ครบในแม่แบบหน้าปก');
 const [crestImage,worldImage]=await Promise.all([
  decodeBitmap(new Blob([await uncompressed(crest)],{type:'image/png'})),
  decodeBitmap(new Blob([await uncompressed(world)],{type:'image/png'}))
 ]);
 return {crest:crestImage,world:worldImage};
}
function heading(c,title,d,width=A4[0]){txt(c,title,width/2,35,{size:17,bold:true,align:'center',max:width-60});txt(c,period(d),width/2,58,{size:13,align:'center'});}
function footer(c,label,size=A4){txt(c,label,size[0]/2,size[1]-22,{size:9,align:'center',max:size[0]-60});}
function cell(c,t,x,y,w,h,{size=10,align='center',fill}={}){box(c,x,y,w,h,fill);txt(c,t,align==='left'?x+3:x+w/2,y+h/2,{size,align,max:w-5});}
async function cover(pages,d,details){
 let p=makePage(),c=p.c;const W=A4[0],H=A4[1],m=45,ww=W-2*m;
 function border(){box(c,23,17,W-46,H-34);box(c,25,19,W-50,H-38);}
 border();const {crest,world}=await loadLogos(d.kind);
 try{const ch=88,cw=ch*crest.width/crest.height,logoW=250,wh=logoW*world.height/world.width,gap=9,left=(W-cw-gap-logoW)/2;c.drawImage(crest,left,29,cw,ch);c.drawImage(world,left+cw+gap,29+(ch-wh)/2,logoW,wh);}finally{crest.close?.();world.close?.();}
 const center=(v,y,size=18,bold=false)=>fixedText(c,v,W/2,y,ww,size,'center',size*1.15,bold);
 center('แบบประเมินการจัดกิจกรรมพัฒนาผู้เรียน',133,22,true);center(`(${labels[d.kind]})`,160,18);
 let y=184;y+=center(`${period(d)}    ${school}`,y,18)+8;y+=center(`กิจกรรม${labels[d.kind]} ${details.activity||d.label}`,y,18)+13;
 txt(c,'ครูที่ปรึกษากิจกรรม',m+8,y,{size:16});y+=19;
 for(const v of [details.advisor1||'........................................................',details.advisor2].filter(Boolean))y+=fixedText(c,v,m+38,y,ww-45,16)+1;
 y+=10;txt(c,'ผลการเรียนรู้ของกิจกรรม',m+8,y,{size:16});y+=19;y+=fixedText(c,details.objectives||'................................................................................................',m+36,y,ww-42,16)+5;
 async function ensure(height){if(y+height<=H-35)return;await appendPage(pages,p);p=makePage();c=p.c;border();center('แบบประเมินการจัดกิจกรรมพัฒนาผู้เรียน (ต่อ)',48,18);center(period(d),73,16);y=105;}
 await ensure(112);txt(c,'สรุปผลการเรียน',m+55,y,{size:16});y+=12;
 const col=ww/4,h=19;
 fixedCell(c,'จำนวนนักเรียน',m,y,col,h*2,16);fixedCell(c,'สรุปผลการเรียน',m+col,y,col*2,h,16);fixedCell(c,'หมายเหตุ',m+col*3,y,col,h*2,16);fixedCell(c,'ผ่าน',m+col,y+h,col,h,16);fixedCell(c,'ไม่ผ่าน',m+col*2,y+h,col,h,16);
 const pass=d.students.filter(s=>s.result==='ผ').length,fail=d.students.filter(s=>s.result==='มผ').length,pending=d.students.length-pass-fail;[d.students.length,pass,fail,pending?`รอประเมิน ${pending} คน`:''].forEach((v,i)=>fixedCell(c,v,m+col*i,y+h*2,col,35,16));y+=h*2+35+16;
 const printed=v=>v?`(${v})`:'(...........................................)';
 // All printed names and roles share the original 16 pt body style.
 async function sign(role,person){const left=m+35,right=m+285,lineLeft=left+32,lineRight=right-9,mid=(lineLeft+lineRight)/2;const names=person?wrap(c,printed(person),lineRight-lineLeft+28,16):[],roleLines=wrap(c,role,ww-285,16);const height=Math.max(17+names.length*16,roleLines.length*17)+2;await ensure(height);txt(c,'ลงชื่อ',left,y,{size:16});line(c,lineLeft,y+5,lineRight,y+5);roleLines.forEach((v,i)=>txt(c,v,right,y+i*17,{size:16}));names.forEach((v,i)=>txt(c,v,mid,y+17+i*17,{size:16,align:'center'}));y+=height;}
 await ensure(45);txt(c,'อนุมัติผลการเรียน',m+4,y,{size:16});y+=19;
 await sign('ครูที่ปรึกษากิจกรรม',details.advisorSign||details.advisor1);await sign('หัวหน้ากิจกรรมพัฒนาผู้เรียน',details.activityHead);await sign('หัวหน้างานวัดผล',details.assessmentHead);
 y+=5;await ensure(50);txt(c,'เรียนเสนอโปรดพิจารณา',m+4,y,{size:16});y+=20;await sign('รองผู้อำนวยการโรงเรียน',details.deputyDirector??'นางสาวอภิญญา ยอดนิล');
 const director=printed(details.director??'นายเกษม รัตนพรหม');await ensure(61+wrap(c,director,ww,16).length*18);y+=7;
 y+=center('(  ) อนุมัติ                      (  ) ไม่อนุมัติ',y,16)+4;txt(c,'ลงชื่อ',W/2-111,y,{size:16});line(c,W/2-78,y+5,W/2+116,y+5);y+=17;y+=center(director,y,16);center(`ผู้อำนวยการ${school}`,y,16);
 await appendPage(pages,p);
}
async function schedule(pages,d,details){
 let p,c,y;const m=32,W=A4[0],widths=[42,82,215,96,W-64-435],headers=['สัปดาห์ที่','วัน/เดือน/ปี','รายการปฏิบัติ','ลงชื่อครูที่ปรึกษา','หมายเหตุ'];
 function start(){
  p=makePage();c=p.c;
  txt(c,`ตารางการจัดกิจกรรม${labels[d.kind]} ${details.activity||d.label}`,W/2,38,{size:18,align:'center',max:W-60});
  txt(c,period(d),W/2,59,{size:16,align:'center'});
  txt(c,`สถานที่การจัดกิจกรรม ${details.place||school}`,W/2,80,{size:16,align:'center',max:W-80});
  let x=m;for(let i=0;i<5;i++){cell(c,headers[i],x,102,widths[i],27,{size:14});x+=widths[i];}
  y=129;
 }
 start();
 for(let i=0;i<20;i++){
  const w=d.calendar?.weeks?.[i],s=details.schedule?.[i]||{},values=[i+1,date(w?.date),s.task||'', '', s.note||w?.note||''];
  const lines=values.map((v,j)=>wrap(c,v,widths[j]-8,14));
  const h=Math.max(27,Math.max(...lines.map(a=>a.length))*15+8);
  if(y+h>802){await appendPage(pages,p);start();}
  let x=m;
  for(let j=0;j<5;j++){
   box(c,x,y,widths[j],h);
   lines[j].forEach((v,k)=>txt(c,v,j===2||j===4?x+4:x+widths[j]/2,y+h/2-(lines[j].length-1)*7.5+k*15,{size:14,align:j===2||j===4?'left':'center',max:widths[j]-8}));
   x+=widths[j];
  }
  y+=h;
 }
 await appendPage(pages,p);
}
async function assessments(pages,d,details){
 const groups=assessmentGroups(d,details),widths=[23,45,108,95,29,...Array(20).fill(14),31,...Array(5).fill(12),31,48],W=LAND[0],m=(W-widths.reduce((a,b)=>a+b,0))/2,top=75,rowH=17,capacity=25;
 const headers=['ที่','เลขประจำตัว','คำนำหน้าและชื่อ','นามสกุล','ชั้น',...Array.from({length:20},(_,i)=>String(i+1)),'เวลา\nเรียน',...Array.from({length:5},(_,i)=>String(i+1)),'ผล\nประเมิน','หมายเหตุ'];
 for(const group of groups){let cursor=0,part=0;
 do{const p=makePage(LAND),c=p.c;part++;
 heading(c,`แบบประเมินการจัดกิจกรรม${labels[d.kind]} ${details.activity||d.label} ${group.label||''}`,d,W);txt(c,`${group.label||'รวมทุกระดับชั้น'} • หน้า ${part}`,W/2,69,{size:12,align:'center'});
 let x=m;for(let j=0;j<widths.length;j++){const w=widths[j];if(j>=26&&j<=30){if(j===26)cell(c,'ผลการเรียนรู้',x,top,w*5,23,{size:11,fill:'#f5f5f5'});cell(c,headers[j],x,top+23,w,37,{size:11,fill:'#f5f5f5'});x+=w;continue;}box(c,x,top,w,60,'#f5f5f5');if(j>=5&&j<25){txt(c,headers[j],x+w/2,top+8,{size:11,align:'center'});line(c,x,top+16,x+w,top+16);const dt=date(d.calendar?.weeks?.[j-5]?.date);if(dt){c.save();c.translate(x+w/2,top+38);c.rotate(-Math.PI/2);txt(c,dt,0,0,{size:11,align:'center',max:40});c.restore();}}else{const lines=wrap(c,headers[j],w-3,12);lines.forEach((v,i)=>txt(c,v,x+w/2,top+30+(i-(lines.length-1)/2)*12,{size:12,align:'center'}));}x+=w;}
 let y=top+60,drawn=0;
 while(cursor<group.students.length&&drawn<capacity){const s=group.students[cursor],values=[d.kind==='club'?cursor+1:s.roll_no??'',s.student_no,name(s),s.last_name,`ม.${s.grade}/${s.room_no}`,...Array.from({length:20},(_,j)=>{const st=s.statuses?.[j];return st==='มา'||st==='สาย'?'/':st==='ลา'||st==='ขาด'?'0':'';}),s.recorded>0?s.attended:'','','','','','',s.result==='รอประเมิน'?'':s.result,s.assessment_note|| (s.result==='มผ'?s.assessment_reason||'':s.result==='รอประเมิน'?'รอประเมิน':'')];
 const h=Math.max(rowH,...values.map((v,j)=>j===2||j===3?17:j===widths.length-1?wrap(c,v,widths[j]-6,10).length*11.2+4:wrap(c,v,widths[j]-6,14).length*15.68+3));if(drawn&&y+h>LAND[1]-36)break;
 let x=m;for(let j=0;j<widths.length;j++){if(j===2||j===3)fittedNameCell(c,values[j],x,y,widths[j],h);else fixedCell(c,values[j],x,y,widths[j],h,j===widths.length-1?10:14);x+=widths[j];}y+=h;cursor++;drawn++;
 }
 while(drawn<20&&y+rowH<=LAND[1]-36){let x=m;for(const w of widths){box(c,x,y,w,rowH);x+=w;}y+=rowH;drawn++;}
 footer(c,'/ = มา/สาย • 0 = ลา/ขาด • ช่องว่าง = ยังไม่มีข้อมูล • ไม่สรุปผลจนบันทึกครบ 20 สัปดาห์',LAND);await appendPage(pages,p);
 }while(cursor<group.students.length);
 }
}
async function photos(pages,d,details,imageBlob){
 const p=makePage(),c=p.c,W=A4[0],m=44,ww=W-2*m;
 txt(c,`ภาพประกอบการจัดกิจกรรม${labels[d.kind]}`,W/2,36,{size:18,align:'center',max:ww});
 const boxY=70,boxH=355;
 if(!imageBlob)box(c,m,boxY,ww,boxH);
 if(imageBlob){
  const im=await decodeBitmap(imageBlob);
  try{
   const ratio=Math.min((ww-16)/im.width,(boxH-16)/im.height);
   const dw=im.width*ratio,dh=im.height*ratio;
   c.drawImage(im,m+(ww-dw)/2,boxY+(boxH-dh)/2,dw,dh);
  }finally{im.close?.();}
 }
 let y=462;
 txt(c,`ชื่อกิจกรรม ${details.photoActivity||details.activity||d.label||'........................................................'}`,m,y,{size:16,max:ww});
 y+=34;
 txt(c,`วัน/เดือน/ปี ที่ทำกิจกรรม ${details.photoDate||'........................................................'}`,m,y,{size:16,max:ww});
 y+=34;
 txt(c,`สถานที่ทำกิจกรรม ${details.place||'........................................................'}`,m,y,{size:16,max:ww});
 y+=38;
 txt(c,'ลักษณะการทำกิจกรรมพอสังเขป',m,y,{size:16,bold:true});
 y+=26;
 fitMulti(c,details.photoDetails||'................................................................................................',m+18,y,ww-36,115,16);
 txt(c,`ครูที่ปรึกษา${labels[d.kind]}`,W-152,760,{size:16,align:'center'});
 let ay=779;for(const v of [details.advisor1||'................................',details.advisor2].filter(Boolean))ay+=fixedText(c,v,W-190,ay,340,16,'center',18);
 await appendPage(pages,p);
}
// Build standard PDF 1.4 objects, JPEG XObjects, and byte-accurate xref table.
export function encodeImagePdf(pages){if(!pages.length)throw Error('ไม่มีหน้าเอกสาร');const parts=[],offsets=[0];let length=0;function push(v){const b=typeof v==='string'?enc.encode(v):v;parts.push(b);length+=b.length;}function obj(id,body){offsets[id]=length;push(`${id} 0 obj\n`);for(const v of Array.isArray(body)?body:[body])push(v);push('\nendobj\n');}push('%PDF-1.4\n%SchoolHub\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);for(let i=0;i<pages.length;i++){const p=pages[i],id=3+i*3,[w,h]=p.size,ops=enc.encode(`q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`);obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);obj(id+1,[`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`,p.bytes,'\nendstream']);obj(id+2,[`<< /Length ${ops.length} >>\nstream\n`,ops,'\nendstream']);}const start=length;push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)push(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});}
export async function exportBookPdf(data,details,imageBlob=null){if(!labels[data.kind])throw Error('ประเภทกิจกรรมไม่ถูกต้อง');await loadDocumentFont();await document.fonts?.ready;const pages=[];await cover(pages,data,details);await schedule(pages,data,details);await assessments(pages,data,details);await photos(pages,data,details,imageBlob);return encodeImagePdf(pages);}

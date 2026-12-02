// SchoolHub v1.9.6: local, image-based PDF. No external service, dependency, or font asset.
import {assessmentGroups} from './assessment-policy.js?v=1.9.6';
import {getEntries,uncompressed} from './form-xlsx.js?v=1.9.6';
const A4=[595.28,841.89],LAND=[841.89,595.28],SCALE=3;
const FONT='"TH Sarabun New", "Sarabun", "Noto Sans Thai", "Noto Sans Thai Looped", "Tahoma", sans-serif';
const enc=new TextEncoder(),labels={club:'ชุมนุม',community:'บำเพ็ญประโยชน์',scout:'ลูกเสือ'};
const period=d=>`ภาคเรียนที่ ${d.term} ปีการศึกษา ${d.year}`;
const school='โรงเรียนเทพศาลาประชาสรรค์';
const date=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?`${m[3]}/${m[2]}/${+m[1]+543}`:String(s||'');};
const name=s=>[s.prefix,s.first_name].filter(Boolean).join(' ');
function font(c,size,bold=false){c.font=`${bold?'bold ':''}${size}px ${FONT}`;}
function txt(c,t,x,y,{size=13,bold=false,align='left',max=Infinity}={}){t=String(t??'');font(c,size,bold);const w=c.measureText(t).width;if(w>max&&w>0)font(c,size*max/w,bold);c.textAlign=align;c.textBaseline='middle';c.fillStyle='#111';c.fillText(t,x,y);}
function line(c,x,y,X,Y){c.strokeStyle='#222';c.lineWidth=.55;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
function box(c,x,y,w,h,fill){if(fill){c.fillStyle=fill;c.fillRect(x,y,w,h);}c.strokeStyle='#222';c.lineWidth=.55;c.strokeRect(x,y,w,h);}
const segments=s=>globalThis.Intl?.Segmenter?[...new Intl.Segmenter('th',{granularity:'grapheme'}).segment(s)].map(x=>x.segment):Array.from(s);
function wrap(c,value,width,size=12){font(c,size);const out=[];for(const paragraph of String(value??'').split(/\r?\n/)){let str='';for(const g of segments(paragraph)){if(str&&c.measureText(str+g).width>width){out.push(str);str=g;}else str+=g;}out.push(str);}return out;}
function multi(c,value,x,y,width,size=13,leading=19){const lines=wrap(c,value,width,size);for(let i=0;i<lines.length;i++)txt(c,lines[i],x,y+i*leading,{size});return lines.length*leading;}
function fitMulti(c,value,x,y,width,height,size=12){let lines=wrap(c,value,width,size);while(lines.length*size*1.45>height&&size>0.5){size*=0.9;lines=wrap(c,value,width,size);}lines.forEach((v,i)=>txt(c,v,x,y+i*size*1.45,{size}));}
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
 const p=makePage(),c=p.c,W=p.size[0],H=p.size[1],m=44,ww=W-2*m;
 const {crest,world}=await loadLogos(d.kind);
 try{
  const ch=79,cw=ch*crest.width/crest.height,wwLogo=236,wh=wwLogo*world.height/world.width,gap=10,left=(W-cw-gap-wwLogo)/2;
  c.drawImage(crest,left,32,cw,ch);c.drawImage(world,left+cw+gap,32+(ch-wh)/2,wwLogo,wh);
 }finally{crest.close?.();world.close?.();}
 box(c,23,23,W-46,H-46);box(c,25,25,W-50,H-50);
 txt(c,'แบบประเมินการจัดกิจกรรมพัฒนาผู้เรียน',W/2,130,{size:18,bold:true,align:'center'});
 txt(c,`(${labels[d.kind]})`,W/2,158,{size:16,align:'center'});
 txt(c,`ภาคเรียนที่ ${d.term} ปีการศึกษา ${d.year}    ${school}`,W/2,185,{size:14,align:'center',max:ww});
 txt(c,`กิจกรรม${labels[d.kind]} ${details.activity||d.label}`,W/2,220,{size:16,align:'center',max:ww});
 txt(c,'ครูที่ปรึกษากิจกรรม',m+8,250,{size:14,bold:true});
 txt(c,details.advisor1||'........................................................',m+27,272,{size:13,max:ww-35});
 if(details.advisor2)txt(c,details.advisor2,m+27,292,{size:13,max:ww-35});
 txt(c,'ผลการเรียนรู้ของกิจกรรม',m+8,318,{size:14,bold:true});
 fitMulti(c,details.objectives||'................................................................................................',m+22,342,ww-44,94,13);
 txt(c,'สรุปผลการเรียน',m+8,450,{size:14,bold:true});
 const col=ww/4,y=463,h=18;
 cell(c,'จำนวนนักเรียน',m,y,col,h*2,{size:12});cell(c,'สรุปผลการเรียน',m+col,y,col*2,h,{size:12});cell(c,'หมายเหตุ',m+col*3,y,col,h*2,{size:12});
 cell(c,'ผ่าน',m+col,y+h,col,h,{size:12});cell(c,'ไม่ผ่าน',m+col*2,y+h,col,h,{size:12});
 const pass=d.students.filter(s=>s.result==='ผ').length,fail=d.students.filter(s=>s.result==='มผ').length,pending=d.students.length-pass-fail;
 [d.students.length,pass,fail,pending?`รอประเมิน ${pending} คน`:''].forEach((v,i)=>cell(c,v,m+col*i,y+h*2,col,36,{size:13}));
 const printed=(v)=>v?`(${v})`:'(...........................................)';
 function sign(role,person,yy){txt(c,'ลงชื่อ',m+12,yy,{size:12});line(c,m+45,yy+5,m+204,yy+5);txt(c,printed(person),m+125,yy+15,{size:11,align:'center',max:164});txt(c,role,m+216,yy,{size:12,max:ww-218});}
 txt(c,'อนุมัติผลการเรียน',m+8,555,{size:14,bold:true});
 sign('ครูที่ปรึกษากิจกรรม',details.advisorSign||details.advisor1,580);
 sign('หัวหน้ากิจกรรมพัฒนาผู้เรียน',details.activityHead,610);
 sign('หัวหน้างานวัดผล',details.assessmentHead,640);
 txt(c,'เรียนเสนอโปรดพิจารณา',m+8,670,{size:13,bold:true});
 sign('รองผู้อำนวยการโรงเรียน',details.deputyDirector??'นางสาวอภิญญา ยอดนิล',693);
 txt(c,'(  ) อนุมัติ                      (  ) ไม่อนุมัติ',W/2,738,{size:13,align:'center'});
 txt(c,'ลงชื่อ',W/2-105,760,{size:12});line(c,W/2-70,765,W/2+110,765);
 txt(c,printed(details.director??'นายเกษม รัตนพรหม'),W/2+20,781,{size:12,align:'center',max:230});
 txt(c,`ผู้อำนวยการ${school}`,W/2,804,{size:12,align:'center',max:ww});
 await appendPage(pages,p);
}
async function schedule(pages,d,details){
 let p,c,y;const m=32,W=A4[0],widths=[42,82,215,96,W-64-435],headers=['สัปดาห์ที่','วัน/เดือน/ปี','รายการปฏิบัติ','ลงชื่อครูที่ปรึกษา','หมายเหตุ'];
 function start(){
  p=makePage();c=p.c;
  txt(c,`ตารางการจัดกิจกรรม${labels[d.kind]} ${details.activity||d.label}`,W/2,38,{size:17,bold:true,align:'center',max:W-60});
  txt(c,period(d),W/2,59,{size:14,align:'center'});
  txt(c,`สถานที่การจัดกิจกรรม ${details.place||school}`,W/2,80,{size:14,align:'center',max:W-80});
  let x=m;for(let i=0;i<5;i++){cell(c,headers[i],x,102,widths[i],27,{size:11,fill:'#f5f5f5'});x+=widths[i];}
  y=129;
 }
 start();
 for(let i=0;i<20;i++){
  const w=d.calendar?.weeks?.[i],s=details.schedule?.[i]||{},values=[i+1,date(w?.date),s.task||'', '', s.note||w?.note||''];
  const lines=values.map((v,j)=>wrap(c,v,widths[j]-8,11));
  const h=Math.max(31,Math.max(...lines.map(a=>a.length))*14+10);
  if(y+h>802){await appendPage(pages,p);start();}
  let x=m;
  for(let j=0;j<5;j++){
   box(c,x,y,widths[j],h);
   lines[j].forEach((v,k)=>txt(c,v,j===2||j===4?x+4:x+widths[j]/2,y+12+k*14,{size:11,align:j===2||j===4?'left':'center',max:widths[j]-8}));
   x+=widths[j];
  }
  y+=h;
 }
 await appendPage(pages,p);
}
async function assessments(pages,d,details){const groups=assessmentGroups(d,details),widths=[23,45,108,95,29,...Array(20).fill(14),31,...Array(5).fill(12),31,48],W=LAND[0],m=(W-widths.reduce((a,b)=>a+b,0))/2,top=85,rowH=16,capacity=25;
 for(const group of groups){const count=Math.max(1,Math.ceil(group.students.length/capacity));for(let part=0;part<count;part++){const p=makePage(LAND),c=p.c;
 heading(c,`แบบประเมินการจัดกิจกรรม${labels[d.kind]} ${details.activity||d.label} ${group.label||''}`,d,W);txt(c,`${group.label||'รวมทุกระดับชั้น'}${count>1?` • หน้า ${part+1}/${count}`:''}`,W/2,76,{size:10,align:'center'});
 const headers=['ที่','เลขประจำตัว','คำนำหน้าและชื่อ','นามสกุล','ชั้น',...Array.from({length:20},(_,i)=>String(i+1)),'เวลาเรียน',...Array.from({length:5},(_,i)=>String(i+1)),'ผลประเมิน','หมายเหตุ'];let x=m;for(let j=0;j<widths.length;j++){const w=widths[j];if(j>=26&&j<=30){if(j===26)cell(c,'ผลการเรียนรู้',x,top,w*5,23,{size:8,fill:'#f5f5f5'});cell(c,headers[j],x,top+23,w,37,{size:9,fill:'#f5f5f5'});x+=w;continue;}box(c,x,top,w,60,'#f5f5f5');if(j>=5&&j<25){txt(c,headers[j],x+w/2,top+8,{size:8,align:'center'});line(c,x,top+16,x+w,top+16);const dt=date(d.calendar?.weeks?.[j-5]?.date);if(dt){c.save();c.translate(x+w/2,top+38);c.rotate(-Math.PI/2);txt(c,dt,0,0,{size:8,align:'center',max:40});c.restore();}}else{txt(c,headers[j],x+w/2,top+30,{size:9,align:'center',max:w-3});}x+=w;}
 const slice=group.students.slice(part*capacity,(part+1)*capacity),rows=Math.max(slice.length,Math.min(20,capacity));for(let i=0;i<rows;i++){const s=slice[i],values=s?[d.kind==='club'?part*capacity+i+1:s.roll_no??'',s.student_no,name(s),s.last_name,`ม.${s.grade}/${s.room_no}`,...Array.from({length:20},(_,j)=>{const st=s.statuses?.[j];return st==='มา'||st==='สาย'?'/':st==='ลา'||st==='ขาด'?'0':'';}),s.recorded>0?s.attended:'','','','','','',s.result==='รอประเมิน'?'':s.result,s.result==='รอประเมิน'?'รอประเมิน':'']:Array(widths.length).fill('');let x=m;for(let j=0;j<widths.length;j++){cell(c,values[j],x,top+60+i*rowH,widths[j],rowH,{size:9,align:j===2||j===3?'left':'center'});x+=widths[j];}}
 footer(c,'/ = มา/สาย • 0 = ลา/ขาด • ช่องว่าง = ยังไม่มีข้อมูล • ไม่สรุปผลจนบันทึกครบ 20 สัปดาห์',LAND);await appendPage(pages,p);}}}
async function photos(pages,d,details,imageBlob){
 const p=makePage(),c=p.c,W=A4[0],m=44,ww=W-2*m;
 txt(c,`ภาพประกอบการจัดกิจกรรม${labels[d.kind]}`,W/2,36,{size:18,bold:true,align:'center',max:ww});
 const boxY=70,boxH=355;
 box(c,m,boxY,ww,boxH);
 if(imageBlob){
  const im=await decodeBitmap(imageBlob);
  try{
   const ratio=Math.min((ww-16)/im.width,(boxH-16)/im.height);
   const dw=im.width*ratio,dh=im.height*ratio;
   c.drawImage(im,m+(ww-dw)/2,boxY+(boxH-dh)/2,dw,dh);
  }finally{im.close?.();}
 }
 let y=462;
 txt(c,`ชื่อกิจกรรม ${details.photoActivity||details.activity||d.label||'........................................................'}`,m,y,{size:15,max:ww});
 y+=34;
 txt(c,`วัน/เดือน/ปี ที่ทำกิจกรรม ${details.photoDate||'........................................................'}`,m,y,{size:14,max:ww});
 y+=34;
 txt(c,`สถานที่ทำกิจกรรม ${details.place||'........................................................'}`,m,y,{size:14,max:ww});
 y+=38;
 txt(c,'ลักษณะการทำกิจกรรมพอสังเขป',m,y,{size:14,bold:true});
 y+=26;
 fitMulti(c,details.photoDetails||'................................................................................................',m+18,y,ww-36,115,13);
 txt(c,'ครูที่ปรึกษาชุมนุม',W-152,760,{size:14,align:'center'});
 txt(c,details.advisor1||'................................',W-152,793,{size:14,align:'center',max:180});
 if(details.advisor2)txt(c,details.advisor2,W-152,815,{size:12,align:'center',max:180});
 await appendPage(pages,p);
}
// Build standard PDF 1.4 objects, JPEG XObjects, and byte-accurate xref table.
export function encodeImagePdf(pages){if(!pages.length)throw Error('ไม่มีหน้าเอกสาร');const parts=[],offsets=[0];let length=0;function push(v){const b=typeof v==='string'?enc.encode(v):v;parts.push(b);length+=b.length;}function obj(id,body){offsets[id]=length;push(`${id} 0 obj\n`);for(const v of Array.isArray(body)?body:[body])push(v);push('\nendobj\n');}push('%PDF-1.4\n%SchoolHub\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);for(let i=0;i<pages.length;i++){const p=pages[i],id=3+i*3,[w,h]=p.size,ops=enc.encode(`q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`);obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);obj(id+1,[`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`,p.bytes,'\nendstream']);obj(id+2,[`<< /Length ${ops.length} >>\nstream\n`,ops,'\nendstream']);}const start=length;push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)push(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});}
export async function exportBookPdf(data,details,imageBlob=null){if(!labels[data.kind])throw Error('ประเภทกิจกรรมไม่ถูกต้อง');await document.fonts?.ready;const pages=[];await cover(pages,data,details);await schedule(pages,data,details);await assessments(pages,data,details);await photos(pages,data,details,imageBlob);return encodeImagePdf(pages);}

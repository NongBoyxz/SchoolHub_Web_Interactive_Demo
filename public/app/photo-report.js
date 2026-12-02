import {icon} from './icons.js?v=1.10.0';
// SchoolHub v1.8: photographs stay on the device. Generate one activity-specific DOCX per download.
import {getEntries, packageZip, updateEntry, uncompressed, crc32} from './form-xlsx.js?v=1.10.0';
import {cropRect,moveCrop,zoomCrop,bindCropGestures} from './crop-gestures.js?v=1.10.0';
const enc = new TextEncoder(), dec = new TextDecoder();
const FRAME_W = 1200, FRAME_H = 900, MAX_SIZE = 10*1024*1024;
const TEMPLATE = {club:'/templates/SchoolHub_Photo_Club_Template.docx',community:'/templates/SchoolHub_Photo_Community_Template.docx',scout:'/templates/SchoolHub_Photo_Community_Template.docx'};
const label = {club:'ชุมนุม',community:'บำเพ็ญประโยชน์',scout:'ลูกเสือ'};
const html = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safe(s,max=240){return String(s??'').trim().slice(0,max);}
function xml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));}
function thaiDate(value){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));return m?`${m[3]}/${m[2]}/${Number(m[1])+543}`:safe(value,35);}
function cleanFile(s){return safe(s,50).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/\s+/g,'_')||'กิจกรรม';}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
export async function createPhotoDocx({kind,imageBlob,activity,date,place,details,advisor1,advisor2}){
 if(!TEMPLATE[kind])throw Error('ประเภทกิจกรรมไม่ถูกต้อง');
 if(!(imageBlob instanceof Blob)||!imageBlob.size||imageBlob.size>MAX_SIZE)throw Error('กรุณาเลือกรูปภาพขนาดไม่เกิน 10 MB');
 const response=await fetch(TEMPLATE[kind],{cache:'force-cache'});if(!response.ok)throw Error('ไม่พบแบบฟอร์มเอกสาร');
 const entries=getEntries(new Uint8Array(await response.arrayBuffer()));
 const values={ACTIVITY:safe(activity,90)||'................................................',DATE:thaiDate(date)||'................................................',
  PLACE:safe(place,90)||'................................................',DETAILS:safe(details,240)||'........................................................................',
  ADVISOR1:safe(advisor1,80)||'....................................',ADVISOR2:safe(advisor2,80)||'....................................'};
 const photo=new Uint8Array(await imageBlob.arrayBuffer());let imageFound=false,documentFound=false;
 const out=[];
 for(const entry of entries){
  if(entry.name==='word/media/image1.jpg'){imageFound=true;out.push({...entry,method:0,packed:photo,plainSize:photo.length,crc:crc32(photo)});continue;}
  if(entry.name==='word/document.xml'){
   documentFound=true;let source=dec.decode(await uncompressed(entry));if(kind==='scout')source=source.replaceAll('บำเพ็ญประโยชน์','ลูกเสือ');
   for(const [key,value] of Object.entries(values)){
     const tag='{{'+key+'}}';if(!source.includes(tag))throw Error('แบบฟอร์มขาดช่องข้อมูล '+key);
     // Existing placeholders are a single w:t node; preserve that run's formatting.
     source=source.replaceAll(tag,xml(value).replace(/\r?\n/g,' '));
   }
   out.push(updateEntry(entry,source));continue;
  }
  out.push(entry);
 }
 if(!imageFound||!documentFound)throw Error('แบบฟอร์มมีโครงสร้างไม่ครบ');
 return {blob:packageZip(out),filename:`SchoolHub_ภาพประกอบ${label[kind]}_${cleanFile(activity)}.docx`};
}
// A file extension is not proof of its encoding. Surface the real format to users
// when a renamed HEIC/AVIF file cannot be decoded as JPEG in their browser.
export function detectImageFormat(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes||[]);
 if(b.length>=3 && b[0]===0xff && b[1]===0xd8 && b[2]===0xff)return 'jpeg';
 if(b.length>=8 && [137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n))return 'png';
 const ascii=(a,z)=>Array.from(b.slice(a,z)).map(c=>String.fromCharCode(c)).join('');
 if(b.length>=12 && ascii(0,4)==='RIFF' && ascii(8,12)==='WEBP')return 'webp';
 if(b.length>=12 && ascii(4,8)==='ftyp'){
   const brands=ascii(8,Math.min(b.length,36));
   if(/heic|heix|hevc|hevx|mif1|msf1/.test(brands))return 'heic';
   if(/avif|avis/.test(brands))return 'avif';
 }
 return 'unknown';
}
function readImageDataURL(file){
 return new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('ไม่สามารถอ่านข้อมูลรูปภาพได้'));
   reader.onerror=()=>reject(Error('เบราว์เซอร์อ่านไฟล์ไม่สำเร็จ'));
   reader.onabort=()=>reject(Error('การอ่านไฟล์ถูกยกเลิก'));
   reader.readAsDataURL(file);
 });
}
function preloadImage(src){
 return new Promise((resolve,reject)=>{
   const picture=new Image();
   picture.onload=()=>{
     if(picture.naturalWidth>0 && picture.naturalHeight>0)resolve(picture);
     else reject(Error('ภาพไม่มีขนาดที่ใช้งานได้'));
   };
   picture.onerror=()=>reject(Error('เบราว์เซอร์ไม่สามารถถอดรหัสภาพได้'));
   picture.src=src;
 });
}
// Display the crop with a normal <img> element. An off-screen canvas is used only
// for the final JPEG; this avoids blank canvas previews on some mobile browsers.
export function cropFrameGeometry(imageWidth,imageHeight,zoom=1,x=0,y=0){
 if(!Number.isFinite(imageWidth)||!Number.isFinite(imageHeight)||imageWidth<=0||imageHeight<=0)throw Error('ขนาดภาพไม่ถูกต้อง');
 if(!Number.isFinite(zoom)||zoom<1||zoom>3)throw Error('ระดับขยายภาพไม่ถูกต้อง');
 const base=Math.max(FRAME_W/imageWidth,FRAME_H/imageHeight),width=imageWidth*base*zoom,height=imageHeight*base*zoom;
 const limitX=(width-FRAME_W)/2,limitY=(height-FRAME_H)/2;
 const dx=Math.max(-limitX,Math.min(limitX,x)),dy=Math.max(-limitY,Math.min(limitY,y));
 return {left:(FRAME_W-width)/2+dx,top:(FRAME_H-height)/2+dy,width,height,x:dx,y:dy};
}
export function mountPhotoReport(container,{kind='club',options={}}={}){
 if(!TEMPLATE[kind])kind='club';
 let img=null,fileUrl=null,x=0,y=0,zoom=1,busy=false,geometry=null,loadToken=0;
 const crop={get image(){return img;},get x(){return x;},set x(v){x=v;},get y(){return y;},set y(v){y=v;},get zoom(){return zoom;},set zoom(v){zoom=v;}};
 const tile=[0,0,FRAME_W,FRAME_H];
 const targets=kind==='club'?(options.clubs||[]):(options.rooms||[]);
 container.innerHTML=`<div class="photo-report stack">
  <div class="banner">แนบภาพประกอบกิจกรรมของโรงเรียน • ครอปภาพก่อนดาวน์โหลดเอกสาร Word • ประมวลผลบนอุปกรณ์ของคุณโดยไม่ส่งภาพขึ้นเซิร์ฟเวอร์</div>
  <div class="photo-layout">
   <section class="card stack"><h3>1. แนบภาพและจัดกรอบ</h3>
    <label class="field"><span>เลือกรูป JPG / PNG / WebP (สูงสุด 10 MB)</span><input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
    <p id="photo-preview-status" class="photo-upload-status" role="status" aria-live="polite">เมื่อเลือกรูปภาพ ระบบจะแสดงตัวอย่างในกรอบด้านล่าง</p>
    <div id="photo-preview-area" class="photo-editor" aria-label="พื้นที่ครอปภาพประกอบ">
      <div id="photo-frame" class="photo-frame" tabindex="0" style="touch-action:auto;user-select:none" role="img" aria-label="ตัวอย่างภาพที่จะใส่ในเอกสาร กรอบแนวนอนสัดส่วน 4 ต่อ 3">
        <div id="photo-placeholder" class="photo-placeholder">${icon('photo')}<span>ยังไม่ได้เลือกรูปภาพ</span><small>รูปตัวอย่างจะแสดงในกรอบนี้</small></div>
        <img id="photo-preview" alt="ตัวอย่างภาพครอป 4 ต่อ 3" draggable="false" hidden>
        <div class="photo-guides" aria-hidden="true"></div>
      </div>
      <p class="mini" id="photo-file-info">ลากเพื่อเลื่อนภาพ • หมุนล้อเมาส์หรือใช้สองนิ้วเพื่อซูม</p>
    </div>
    <canvas id="photo-crop" width="${FRAME_W}" height="${FRAME_H}" hidden aria-hidden="true"></canvas>
    <div class="actions"><button class="btn" type="button" id="photo-out" disabled aria-label="ซูมออก">${icon('zoomOut')}</button><button class="btn" type="button" id="photo-in" disabled aria-label="ซูมเข้า">${icon('zoomIn')}</button><strong id="photo-scale-label">100%</strong></div>
    <button class="btn" id="photo-center" type="button" disabled>คืนค่าภาพ</button>
   </section>
   <section class="card stack"><h3>2. ข้อมูลในเอกสาร ${label[kind]}</h3>
    <label class="field"><span>เลือก${kind==='club'?'ชุมนุม':'ห้องเรียน'}เพื่อช่วยกรอกชื่อกิจกรรม</span><select id="photo-target"><option value="">กรอกเอง</option>${targets.map(t=>`<option value="${html(t.id)}">${html(kind==='club'?t.name:`ม.${t.grade}/${t.room_no}`)}</option>`).join('')}</select></label>
    <label class="field"><span>ชื่อกิจกรรม</span><input id="photo-activity" maxlength="90" placeholder="ระบุชื่อกิจกรรม"></label>
    <label class="field"><span>วันที่ทำกิจกรรม</span><input id="photo-date" type="date"></label>
    <label class="field"><span>สถานที่ทำกิจกรรม</span><input id="photo-place" maxlength="90"></label>
    <label class="field"><span>ลักษณะการทำกิจกรรมพอสังเขป</span><textarea id="photo-details" maxlength="240" rows="3" placeholder="เขียนสรุปกิจกรรม (ไม่เกิน 240 ตัวอักษร)"></textarea></label>
    <div class="grid2"><label class="field"><span>ครูที่ปรึกษาคนที่ 1</span><input id="photo-advisor1" maxlength="80"></label><label class="field"><span>ครูที่ปรึกษาคนที่ 2</span><input id="photo-advisor2" maxlength="80"></label></div>
    <p class="sub">เมื่อกดดาวน์โหลด ภาพที่แสดงอยู่ในกรอบจะถูกใส่ในเอกสาร Word A4 ของ${label[kind]}เพียงประเภทเดียว</p>
    <button type="button" class="btn primary" id="photo-download" disabled>${icon('download')} ดาวน์โหลดภาพประกอบ${label[kind]} (.docx)</button><p id="photo-message" role="status" aria-live="polite" class="sub"></p>
   </section></div></div>`;
 const $=id=>container.querySelector('#'+id),cv=$('photo-crop'),ctx=cv.getContext('2d'),frame=$('photo-frame');
 let preview=$('photo-preview');
 const previewStatus=$('photo-preview-status');
 const message=$('photo-message');
 function resetImage(){
   loadToken++;gestures.clear();
   if(fileUrl){URL.revokeObjectURL(fileUrl);fileUrl=null;}
   img=null;geometry=null;x=0;y=0;zoom=1;preview.hidden=true;preview.removeAttribute('src');
   $('photo-placeholder').hidden=false;$('photo-in').disabled=true;$('photo-out').disabled=true;frame.style.cursor='default';frame.style.touchAction='auto';
   $('photo-center').disabled=true;$('photo-download').disabled=true;$('photo-scale-label').textContent='100%';
   $('photo-file-info').textContent='ลากเพื่อเลื่อนภาพ • หมุนล้อเมาส์หรือใช้สองนิ้วเพื่อซูม';
   previewStatus.dataset.state='idle';previewStatus.textContent='เมื่อเลือกรูปภาพ ระบบจะแสดงตัวอย่างในกรอบด้านล่าง';
 }
 function draw(){
   if(!img)return;
   geometry=cropRect(crop,tile);$('photo-scale-label').textContent=Math.round(zoom*100)+'%';$('photo-in').disabled=zoom>=3;$('photo-out').disabled=zoom<=1;
   // Percent sizing makes the preview reliable even if the CSS frame is resized.
   preview.style.left=(geometry.left/FRAME_W*100)+'%';
   preview.style.top=(geometry.top/FRAME_H*100)+'%';
   preview.style.width=(geometry.width/FRAME_W*100)+'%';
   preview.style.height=(geometry.height/FRAME_H*100)+'%';
 }
 // Use FileReader as the primary path. Some browsers/extensions reject blob: image
 // URLs even when the file picker accepted the JPEG; object URLs remain a fallback.
 async function handleFileSelection(){
   const file=$('photo-file').files?.[0];
   resetImage();message.textContent='';
   const current=loadToken;
   if(!file)return;
   function fail(info){
     if(current!==loadToken)return;
     previewStatus.dataset.state='error';previewStatus.textContent=info;
     message.textContent=info;
     $('photo-file-info').textContent=`ไฟล์: ${file.name}`;
   }
   if(file.size>MAX_SIZE){fail('ไฟล์ใหญ่เกิน 10 MB กรุณาลดขนาดแล้วเลือกใหม่');return;}
   if(!file.size){fail('ไฟล์ภาพว่างเปล่า กรุณาเลือกไฟล์ใหม่');return;}
   if(!file.type.startsWith('image/')&&!/\.(jpg|jpeg|png|webp|heic|heif)$/i.test(file.name)){
     fail('รองรับรูปภาพ JPG, PNG และ WebP เท่านั้น');return;
   }
   previewStatus.dataset.state='loading';previewStatus.textContent=`กำลังอ่านรูป ${file.name}…`;
   let format='unknown';
   try{format=detectImageFormat(new Uint8Array(await file.slice(0,36).arrayBuffer()));}catch{}
   if(current!==loadToken)return;
   if(format==='heic'||format==='avif'){
     // Do attempt to decode (Safari can support HEIC), but report the actual type if it fails.
     previewStatus.textContent=`ตรวจพบภาพ ${format.toUpperCase()} กำลังตรวจความเข้ากันได้กับเบราว์เซอร์…`;
   }
   let loaded=null;
   try{
     const dataURL=await readImageDataURL(file);
     if(current!==loadToken)return;
     loaded=await preloadImage(dataURL);
   }catch(e){/* Local file reader failed; try an object URL instead. */}
   if(current!==loadToken)return;
   if(!loaded){
     try{
       fileUrl=URL.createObjectURL(file);
       loaded=await preloadImage(fileUrl);
     }catch(e){
       if(format==='heic'||format==='avif'){
         fail(`ไฟล์นี้เป็น ${format.toUpperCase()} แม้ชื่อจะลงท้าย .jpg เบราว์เซอร์นี้เปิดไม่ได้ กรุณาแปลงเป็น JPG หรือ PNG ก่อน`);
       }else if(format==='unknown'){
         fail('ไม่พบข้อมูลภาพ JPG/PNG/WebP ที่อ่านได้ ไฟล์อาจเสียหรือใช้นามสกุลไม่ตรงกับชนิดภาพ กรุณาลองเปิดไฟล์ด้วยแอปรูปภาพแล้วบันทึกเป็น JPG ใหม่');
       }else{
         fail(`เปิดตัวอย่างภาพไม่สำเร็จ (${format.toUpperCase()}) กรุณาลองบันทึกภาพเป็น JPG ใหม่ หรือใช้ Chrome/Edge ล่าสุด`);
       }
       return;
     }
   }
   if(current!==loadToken)return;
   img=loaded;x=0;y=0;zoom=1;
   // Move the *already decoded* image into the crop frame instead of loading it
   // a second time as another <img>. This eliminates a second source failure/race.
   loaded.id='photo-preview';loaded.alt='ตัวอย่างภาพครอป 4 ต่อ 3';loaded.draggable=false;
   loaded.hidden=false;preview.replaceWith(loaded);preview=loaded;
   $('photo-placeholder').hidden=true;
   frame.style.cursor='grab';frame.style.touchAction='none';$('photo-center').disabled=false;$('photo-download').disabled=false;
   $('photo-file-info').textContent=`${file.name} • ${img.naturalWidth} × ${img.naturalHeight} พิกเซล • ลากเพื่อเลื่อนและซูมเพื่อครอป`;
   previewStatus.dataset.state='success';previewStatus.textContent=`แสดงภาพตัวอย่างแล้ว (${format==='unknown'?'ไฟล์ภาพ':format.toUpperCase()}) • สามารถครอปภาพได้ทันที`;
   message.textContent='';draw();
 }
 $('photo-file').addEventListener('change',handleFileSelection);
 const gestures=bindCropGestures(frame,{tiles:()=>[tile],photos:()=>img?[crop]:[],change:draw});
 function zoomBy(f){if(img){zoomCrop(crop,tile,zoom*f,{x:FRAME_W/2,y:FRAME_H/2});draw();}}
 $('photo-in').onclick=()=>zoomBy(1.15);$('photo-out').onclick=()=>zoomBy(1/1.15);
 $('photo-center').onclick=()=>{x=y=0;zoom=1;draw();};
 frame.addEventListener('keydown',e=>{if(!img)return;const dirs={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};if(e.key in dirs){e.preventDefault();moveCrop(crop,tile,...dirs[e.key]);draw();}else if(['+','=','-'].includes(e.key)){e.preventDefault();zoomBy(e.key==='-'?1/1.15:1.15);}});
 $('photo-target').onchange=()=>{const entry=targets.find(t=>String(t.id)===$('photo-target').value);if(entry)$('photo-activity').value=kind==='club'?entry.name:`บำเพ็ญประโยชน์ ห้อง ม.${entry.grade}/${entry.room_no}`;};
 $('photo-download').onclick=async()=>{
   if(!img||!geometry||busy)return;busy=true;$('photo-download').disabled=true;message.textContent='กำลังสร้างเอกสาร Word…';
   try{
     if(!ctx)throw Error('เบราว์เซอร์ไม่รองรับการครอปรูป กรุณาลองเบราว์เซอร์อื่น');
     ctx.clearRect(0,0,FRAME_W,FRAME_H);
     ctx.drawImage(img,geometry.left,geometry.top,geometry.width,geometry.height);
     const blob=await new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(Error('ครอปรูปไม่สำเร็จ')),'image/jpeg',.91));
     const result=await createPhotoDocx({kind,imageBlob:blob,activity:$('photo-activity').value,date:$('photo-date').value,
       place:$('photo-place').value,details:$('photo-details').value,advisor1:$('photo-advisor1').value,advisor2:$('photo-advisor2').value});
     download(result.blob,result.filename);message.textContent='สร้างเอกสารสำเร็จ • ใช้ภาพที่ครอปในกรอบตัวอย่าง';
   }catch(e){message.textContent='สร้างเอกสารไม่สำเร็จ: '+e.message;}
   finally{busy=false;$('photo-download').disabled=!img;}
 };
}

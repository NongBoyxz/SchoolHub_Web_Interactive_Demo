import {icon} from './icons.js?v=1.10.0';
// SchoolHub v1.10.0 — official-template activity book exports; all photographs stay on the device.
import {getEntries,packageZip,updateEntry,uncompressed,crc32,buildBookWorkbooks} from './form-xlsx.js?v=1.10.0';
import {createPhotoDocx,detectImageFormat} from './photo-report.js?v=1.10.0';
import {cropRect,moveCrop,zoomCrop,bindCropGestures} from './crop-gestures.js?v=1.10.0';
const enc=new TextEncoder(),dec=new TextDecoder();
export const activityLabels={club:'ชุมนุม',community:'บำเพ็ญประโยชน์',scout:'ลูกเสือ'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const entry=(name,packed)=>({name,packed,plainSize:packed.length,crc:crc32(packed),method:0});
export function downloadFile(blob,name){const type=/\.docx$/i.test(name)?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':/\.xlsx$/i.test(name)?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':blob.type;if(type!==blob.type)blob=blob.slice(0,blob.size,type);const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
export async function coverDoc(data,details){const r=await fetch(`/templates/SchoolHub_Cover_${data.kind==='club'?'club':'community'}_v196.docx`);if(!r.ok)throw Error('ไม่พบต้นฉบับหน้าปก');const files=getEntries(new Uint8Array(await r.arrayBuffer()));const stats={passed:data.students.filter(s=>s.result==='ผ').length,failed:data.students.filter(s=>s.result==='มผ').length,pending:data.students.filter(s=>s.result==='รอประเมิน').length};const values={KIND:activityLabels[data.kind],TERM:data.term,YEAR:data.year,ACTIVITY:details.activity||data.label,ADVISOR1:details.advisor1||'................................',ADVISOR2:details.advisor2||'................................',OBJECTIVES:details.objectives||'................................',TOTAL:data.students.length,PASSED:stats.passed,FAILED:stats.failed,NOTE:stats.pending?'รอประเมิน '+stats.pending+' คน':'',ADVISOR_SIGN:details.advisorSign||details.advisor1||'........................',ACTIVITY_HEAD:details.activityHead||'........................',ASSESSMENT_HEAD:details.assessmentHead||'........................',DEPUTY_DIRECTOR:(details.deputyDirector??'นางสาวอภิญญา ยอดนิล')||'........................',DIRECTOR:(details.director??'นายเกษม รัตนพรหม')||'........................'};const out=[];
 for(const file of files){if(file.name!=='word/document.xml'){out.push(file);continue;}let text=dec.decode(await uncompressed(file));for(const k of Object.keys(values)){if(!text.includes('{{'+k+'}}'))throw Error('ต้นฉบับขาดช่อง '+k);}text=text.replace(/\{\{([A-Z_0-9]+)\}\}/g,(tag,k)=>Object.hasOwn(values,k)?escape(values[k]).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">'):tag);out.push(updateEntry(file,text));}return packageZip(out);}
export function photoTiles(count,layout='auto'){
 if(count===1)return [[0,0,1200,900]];
 if(count===2){if(layout==='stack')return [[0,0,1200,448],[0,452,1200,448]];return [[0,0,598,900],[602,0,598,900]];}
 if(count===3){if(layout==='top')return [[0,0,1200,448],[0,452,598,448],[602,452,598,448]];return [[0,0,598,900],[602,0,598,448],[602,452,598,448]];}
 if(count===4)return [[0,0,598,448],[602,0,598,448],[0,452,598,448],[602,452,598,448]];
 return [];
}
function layoutChoices(count){
 if(count===2)return [{value:'side',label:'ซ้าย-ขวา'},{value:'stack',label:'บน-ล่าง'}];
 if(count===3)return [{value:'side',label:'ซ้ายใหญ่ + ขวา 2 ช่อง'},{value:'top',label:'บนกว้าง + ล่าง 2 ช่อง'}];
 if(count===4)return [{value:'grid',label:'ตาราง 2 × 2'}];
 return [];
}
function ensureLayout(draft){
 const choices=layoutChoices(draft.images.length);
 if(!choices.length){delete draft.layout;return 'auto';}
 const values=choices.map(x=>x.value);
 if(!values.includes(draft.layout))draft.layout=choices[0].value;
 return draft.layout;
}
// Keep File references alive until decoding finishes (important for iOS Photos).
export const MAX_SOURCE_BYTES=30*1024*1024;
function timed(promise,ms=25000){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('อ่านรูปนานเกินกำหนด')),ms);})]).finally(()=>clearTimeout(timer));}
function loadImage(src){return timed(new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('ถอดรหัสภาพไม่ได้'));im.src=src;}));}
function dataURL(file){return timed(new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=r.onabort=()=>reject(Error('อ่านไฟล์ไม่ได้'));r.readAsDataURL(file);}));}
function normalizedImage(im){
 const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;if(!w||!h)throw Error('ขนาดภาพไม่ถูกต้อง');
 const factor=Math.min(1,2000/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*factor));c.height=Math.max(1,Math.round(h*factor));
 const ctx=c.getContext('2d');if(!ctx)throw Error('หน่วยความจำไม่พอ');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);return c;
}
export async function imageFromFile(f){
 if(!f.size)throw Error('ไฟล์ว่างเปล่า กรุณาเลือกรูปที่ดาวน์โหลดจาก iCloud แล้ว');if(f.size>MAX_SOURCE_BYTES)throw Error('ไฟล์เกิน 30 MB กรุณาลดขนาดก่อน');
 let format='unknown';try{format=detectImageFormat(new Uint8Array(await f.slice(0,36).arrayBuffer()));}catch{}
 const mime={jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',avif:'image/avif'}[format];
 const blob=mime&&f.type!==mime?f.slice(0,f.size,mime):f;
 // A canvas retains pixels even after the object URL is released. Do not retain a revoked <img>.
 let url;try{url=URL.createObjectURL(blob);return normalizedImage(await loadImage(url));}catch{}finally{if(url)URL.revokeObjectURL(url);}
 if(globalThis.createImageBitmap){let im;try{im=await createImageBitmap(blob);return normalizedImage(im);}catch{}finally{im?.close?.();}}
 try{return normalizedImage(await loadImage(await dataURL(blob)));}catch{}
 if(format==='heic'||/heic|heif/i.test(f.type+' '+f.name))throw Error('เครื่องนี้อ่าน HEIC ไม่ได้ กรุณาเลือกภาพ JPEG หรือบันทึกเป็น JPEG ด้วยแอปคำสั่งลัด (Shortcuts) แล้วลองใหม่');
 throw Error('เปิดภาพไม่ได้ กรุณาเลือกรูปใหม่จาก Photos/Files หรือใช้ JPG/PNG');
}
export const MAX_COLLAGE_IMAGES=4;
// Add successful files in selection order without replacing existing crop objects.
// A failed file never consumes a slot. Excess files are reported, not substituted.
export async function appendCollageFiles(images,files,decode=imageFromFile){
 const result={added:0,skipped:0,errors:[]};
 for(const file of files){
  if(images.length>=MAX_COLLAGE_IMAGES){result.skipped++;continue;}
  try{const image=await decode(file);if(!(image?.naturalWidth||image?.width)||!(image?.naturalHeight||image?.height))throw Error('ขนาดภาพไม่ถูกต้อง');images.push({image,name:file.name,zoom:1,x:0,y:0});result.added++;}
  catch(error){result.errors.push(`${file.name||'ไฟล์ภาพ'}: ${error.message||'เปิดภาพไม่ได้'}`);}
 }
 return result;
}
export function mountCollage(host,draft){
 host.classList.add('collage-editor');
 const pickerId='collage-file-'+Math.random().toString(36).slice(2);
 host.innerHTML=`<div data-drop class="collage-drop">
 <strong>ลากไฟล์ภาพมาวางที่นี่ หรือกดเพิ่มภาพ</strong>
 <p class="sub">เพิ่มทีละภาพหรือหลายภาพพร้อมกัน • JPG / PNG / WebP / HEIC (ถ้าเครื่องรองรับ) • ไม่เกิน 30 MB/ภาพ</p>
 <div class="collage-upload-row"><input id="${pickerId}" class="collage-native-picker" type="file" multiple accept="image/*,.heic,.heif" aria-label="เพิ่มภาพกิจกรรม"><label for="${pickerId}" class="btn primary collage-add" data-add>${icon('plus')}<span data-add-text>เพิ่มภาพ</span></label><strong data-count aria-live="polite">0 / 4 ภาพ</strong></div>
 </div>
 <p role="status" aria-live="polite" class="sub collage-message" data-message></p>
 <label class="field collage-layout" data-layout-wrap hidden><span>รูปแบบการแบ่งช่องภาพ</span><select data-layout></select></label>
 <div class="collage-tools" data-tools hidden>
 <div class="collage-pick" data-pick aria-label="เลือกภาพ"></div>
 <div class="collage-adjust"><span data-scale class="collage-scale" aria-live="polite"></span><button type="button" class="btn" data-zoom-out aria-label="ซูมออก">${icon('zoomOut')}</button><button type="button" class="btn" data-zoom-in aria-label="ซูมเข้า">${icon('zoomIn')}</button></div>
 <div class="collage-actions"><button type="button" class="btn" data-reset>${icon('reset')} คืนค่าภาพ</button><button type="button" class="btn collage-remove" data-remove>${icon('trash')} ลบภาพที่เลือก</button><button type="button" class="btn crop-scroll-toggle" data-scroll aria-pressed="false">${icon('move')} <span data-scroll-text>เลื่อนหน้าแทนปรับภาพ</span></button></div>
 <p class="sub collage-help">ลากภาพเพื่อจัดตำแหน่ง • หมุนล้อเมาส์หรือใช้สองนิ้วเพื่อซูม</p></div>
 <div class="collage-empty" data-empty>ยังไม่ได้แนบภาพกิจกรรม</div>
 <canvas width="1200" height="900" tabindex="0" aria-label="พรีวิวภาพกิจกรรม ลากเพื่อเลื่อน หมุนล้อหรือกดบวกและลบเพื่อซูม ใช้ลูกศรเพื่อเลื่อนภาพที่เลือก" hidden></canvas>`;
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d'),msg=host.querySelector('[data-message]'),tools=host.querySelector('[data-tools]'),pick=host.querySelector('[data-pick]'),scale=host.querySelector('[data-scale]');
 const input=host.querySelector('input[type=file]'),add=host.querySelector('[data-add]'),count=host.querySelector('[data-count]'),drop=host.querySelector('[data-drop]'),remove=host.querySelector('[data-remove]');
 const layoutWrap=host.querySelector('[data-layout-wrap]'),layoutSelect=host.querySelector('[data-layout]');
 let selected=0,dragDepth=0,scrollMode=false,frame=0;
 const tiles=()=>photoTiles(draft.images.length,ensureLayout(draft));
 function draw(){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,900);
  for(const [i,tile] of tiles().entries()){
   const [x,y,w,h]=tile,p=draft.images[i],r=cropRect(p,tile);
   ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(p.image,r.left,r.top,r.width,r.height);ctx.restore();
  }
  if(!draft.images.length){ctx.fillStyle='#456477';ctx.font='32px sans-serif';ctx.textAlign='center';ctx.fillText('เลือกภาพเพื่อดูตัวอย่าง',600,450);}
  const p=draft.images[selected];scale.textContent=p?`ภาพ ${selected+1} · ${Math.round(p.zoom*100)}%`:'';
  scale.title=p?.name||'';
  host.querySelector('[data-zoom-out]').disabled=!p||p.zoom<=1;
  host.querySelector('[data-zoom-in]').disabled=!p||p.zoom>=3;
 }
 function select(i){selected=i;for(const b of pick.querySelectorAll('button')){const on=Number(b.dataset.image)===i;b.classList.toggle('primary',on);b.setAttribute('aria-pressed',String(on));}const p=draft.images[i];scale.textContent=p?`ภาพ ${i+1} · ${Math.round(p.zoom*100)}%`:'';scale.title=p?.name||'';}
 function scheduleDraw(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw();});}
 const gestures=bindCropGestures(canvas,{tiles,photos:()=>scrollMode?[]:draft.images,change:scheduleDraw,select});
 const scrollButton=host.querySelector('[data-scroll]');
 function syncScroll(){canvas.style.touchAction=draft.images.length&&!scrollMode?'none':'auto';canvas.style.cursor=draft.images.length&&!scrollMode?'grab':'default';scrollButton.setAttribute('aria-pressed',String(scrollMode));scrollButton.querySelector('[data-scroll-text]').textContent=scrollMode?'กลับไปปรับภาพ':'เลื่อนหน้าแทนปรับภาพ';}
 scrollButton.onclick=()=>{gestures.clear();scrollMode=!scrollMode;syncScroll();};
 function controls(){
  selected=Math.min(selected,Math.max(0,draft.images.length-1));
  const full=draft.images.length>=MAX_COLLAGE_IMAGES,busy=Boolean(draft.pending);
  const choices=layoutChoices(draft.images.length);
  if(choices.length){const current=ensureLayout(draft);layoutWrap.hidden=false;layoutSelect.innerHTML=choices.map(choice=>`<option value="${choice.value}" ${choice.value===current?'selected':''}>${choice.label}</option>`).join('');layoutSelect.disabled=busy;}else{layoutWrap.hidden=true;layoutSelect.innerHTML='';delete draft.layout;}
  count.textContent=`${draft.images.length} / ${MAX_COLLAGE_IMAGES} ภาพ`;
  input.disabled=full||busy;add.setAttribute('aria-disabled',String(full||busy));host.querySelector('[data-add-text]').textContent=busy?'กำลังอ่านภาพ…':full?'ครบ 4 ภาพแล้ว':'เพิ่มภาพ';remove.disabled=busy;
  tools.hidden=!draft.images.length;canvas.hidden=!draft.images.length;host.querySelector('[data-empty]').hidden=Boolean(draft.images.length);
  syncScroll();
  pick.innerHTML=draft.images.map((_,i)=>`<button type="button" class="btn" data-image="${i}">ภาพ ${i+1}</button>`).join('');
  pick.querySelectorAll('button').forEach(b=>{b.title=draft.images[Number(b.dataset.image)].name||'';b.onclick=()=>{select(Number(b.dataset.image));draw();};});
  select(selected);draw();
 }
 function zoomBy(f){const p=draft.images[selected],t=tiles()[selected];if(!p||!t)return;zoomCrop(p,t,p.zoom*f,{x:t[0]+t[2]/2,y:t[1]+t[3]/2});draw();}
 host.querySelector('[data-zoom-in]').onclick=()=>zoomBy(1.15);
 host.querySelector('[data-zoom-out]').onclick=()=>zoomBy(1/1.15);
 host.querySelector('[data-reset]').onclick=()=>{const p=draft.images[selected];if(p){Object.assign(p,{zoom:1,x:0,y:0});draw();}};
 remove.onclick=()=>{if(draft.pending||!draft.images[selected])return;gestures.clear();draft.images.splice(selected,1);controls();msg.textContent='ลบภาพแล้ว • สามารถเพิ่มภาพใหม่ได้';};
 canvas.addEventListener('keydown',e=>{
  const p=draft.images[selected],t=tiles()[selected];if(!p||!t)return;
  const step=e.shiftKey?40:10,dirs={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  if(e.key in dirs){e.preventDefault();moveCrop(p,t,...dirs[e.key]);draw();}
  else if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();zoomBy(e.key==='-'?1/1.15:1.15);}
 });
 async function addFiles(files){
  if(!files.length)return;
  if(draft.pending){msg.textContent='กำลังอ่านภาพชุดก่อนหน้า กรุณารอจนเสร็จแล้วเพิ่มอีกครั้ง';return;}
  if(draft.images.length>=MAX_COLLAGE_IMAGES){msg.textContent='ครบ 4 ภาพแล้ว • ลบภาพที่ไม่ต้องการก่อนเพิ่มใหม่';return;}
  gestures.clear();
  // Decode into a temporary array. Commit the new layout in one step so pointer
  // events during loading cannot use a partially updated set of tiles.
  const before=draft.images.length,working=[...draft.images];
  msg.textContent='กำลังอ่านภาพ…';
  draft.pending=(async()=>{const result=await appendCollageFiles(working,files);draft.images.push(...working.slice(before));return result;})();
  const pending=draft.pending;controls();
  try{
   const result=await pending;gestures.clear();if(result.added)selected=before;
   msg.textContent=[result.added?`เพิ่ม ${result.added} ภาพแล้ว • ภาพเดิมยังอยู่`: 'ไม่มีภาพใหม่ถูกเพิ่ม',result.skipped?`ไม่ได้เพิ่ม ${result.skipped} ไฟล์ เพราะครบ 4 ภาพ`: '',...result.errors].filter(Boolean).join('\n');
  }catch(error){msg.textContent=error.message;}
  finally{if(draft.pending===pending)delete draft.pending;controls();}
 }
 layoutSelect.onchange=()=>{draft.layout=layoutSelect.value;gestures.clear();draw();};
 input.onchange=async e=>{const files=Array.from(e.target.files||[]);if(!files.length)return;try{await addFiles(files);}finally{input.value='';}};
 const hasFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
 function highlight(on){drop.style.borderColor=on?'#247ca2':'#9db9c9';drop.style.background=on?'#dff2fa':'#f6fafc';}
 host.addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();dragDepth++;highlight(true);});
 host.addEventListener('dragover',e=>{if(!hasFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect=draft.pending||draft.images.length>=MAX_COLLAGE_IMAGES?'none':'copy';highlight(true);});
 host.addEventListener('dragleave',()=>{dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)highlight(false);});
 host.addEventListener('drop',e=>{if(!e.dataTransfer?.files?.length&&!hasFiles(e))return;e.preventDefault();dragDepth=0;highlight(false);void addFiles(Array.from(e.dataTransfer.files));});
 controls();
 // Switching between Photos and Export while a file is being decoded must not
 // leave the new view showing a stale count or locked picker.
 if(draft.pending){const pending=draft.pending;msg.textContent='กำลังอ่านภาพ…';pending.then(()=>{if(draft.pending===pending)delete draft.pending;controls();msg.textContent='อ่านภาพเสร็จแล้ว';},error=>{if(draft.pending===pending)delete draft.pending;controls();msg.textContent=error.message;});}
 return async()=>{if(draft.pending)throw Error('กำลังอ่านภาพ กรุณาลองดาวน์โหลดอีกครั้งหลังอ่านภาพเสร็จ');if(!draft.images.length)throw Error('กรุณาแนบภาพอย่างน้อย 1 ภาพ');draw();return new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('สร้างภาพไม่ได้')),'image/jpeg',.92));};
}
export function bookWarnings(data,d,imageCount){const warnings=[];
 if(data.calendar?.weeks?.length!==20)warnings.push('ยังไม่ได้ตั้งปฏิทินกลางครบ 20 สัปดาห์ (เว้นวันที่ที่ยังไม่มีข้อมูล)');
 if(data.students.some(s=>s.result==='รอประเมิน'))warnings.push('ยังมีนักเรียนรอประเมิน (ไม่กำหนดผลผ่าน/ไม่ผ่านแทน)');
 if(!data.students.length)warnings.push('ยังไม่มีรายชื่อนักเรียน');
 if(!d.advisor1||!d.objectives||!d.schedule?.every(w=>String(w.task||'').trim())||d.schedule?.length!==20||!d.photoDate||!d.photoDetails)warnings.push('รายละเอียดกิจกรรมบางส่วนยังไม่ครบ (เว้นช่องว่างไว้)');
 if(!imageCount)warnings.push('ยังไม่ได้แนบภาพกิจกรรม (สร้างหน้าภาพประกอบเปล่า)');
 return warnings;
}
async function blankPhoto(){const c=document.createElement('canvas');c.width=1200;c.height=900;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('สร้างหน้าภาพเปล่าไม่ได้')),'image/jpeg',.92));}
export async function photoDoc(data,d,imageBlob){if(!imageBlob)imageBlob=await blankPhoto();const result=await createPhotoDocx({kind:data.kind==='scout'?'scout':data.kind,imageBlob,activity:d.photoActivity||d.activity||data.label,date:d.photoDate,place:d.place,details:d.photoDetails,advisor1:d.advisor1,advisor2:d.advisor2});return result.blob;}
export async function exportBook(data,d,imageBlob){const files=[{name:'01_cover.docx',blob:await coverDoc(data,d)},...await buildBookWorkbooks(data,d,activityLabels[data.kind]),{name:'04_photos.docx',blob:await photoDoc(data,d,imageBlob)}];const entries=[];for(const f of files)entries.push(entry(f.name,new Uint8Array(await f.blob.arrayBuffer())));entries.push(entry('README.txt',enc.encode('SchoolHub 1.10.0\nOrder: 01 cover, 02 schedule, 03 assessment page(s), 04 photos.\nPhoto page supports selectable image layouts when more than one image is attached. Confidential student records. PDF is also available directly in SchoolHub. For exact Office rendering use scripts/export-book-pdf.py locally; never upload this ZIP to a public conversion website.\n')));return packageZip(entries);}

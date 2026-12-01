// SchoolHub v1.9 — official-template activity book exports; all photographs stay on the device.
import {getEntries,packageZip,updateEntry,uncompressed,crc32,buildBookWorkbooks} from './form-xlsx.js?v=1.9.2';
import {createPhotoDocx} from './photo-report.js?v=1.9.2';
import {cropRect,moveCrop,zoomCrop,bindCropGestures} from './crop-gestures.js?v=1.9.2';
const enc=new TextEncoder(),dec=new TextDecoder();
export const activityLabels={club:'ชุมนุม',community:'บำเพ็ญประโยชน์',scout:'ลูกเสือ'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const entry=(name,packed)=>({name,packed,plainSize:packed.length,crc:crc32(packed),method:0});
export function downloadFile(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
export async function coverDoc(data,details){const r=await fetch(`/templates/SchoolHub_Cover_${data.kind==='club'?'club':'community'}.docx`);if(!r.ok)throw Error('ไม่พบต้นฉบับหน้าปก');const files=getEntries(new Uint8Array(await r.arrayBuffer()));const stats={passed:data.students.filter(s=>s.result==='ผ').length,failed:data.students.filter(s=>s.result==='มผ').length,pending:data.students.filter(s=>s.result==='รอประเมิน').length};const values={KIND:activityLabels[data.kind],TERM:data.term,YEAR:data.year,ACTIVITY:details.activity||data.label,ADVISOR1:details.advisor1||'................................',ADVISOR2:details.advisor2||'................................',OBJECTIVES:details.objectives||'................................',TOTAL:data.students.length,PASSED:stats.passed,FAILED:stats.failed,NOTE:stats.pending?'รอประเมิน '+stats.pending+' คน':''};const out=[];
 for(const file of files){if(file.name!=='word/document.xml'){out.push(file);continue;}let text=dec.decode(await uncompressed(file));for(const [k,v] of Object.entries(values)){const tag='{{'+k+'}}';if(!text.includes(tag))throw Error('ต้นฉบับขาดช่อง '+k);text=text.replaceAll(tag,()=>escape(v).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">'));}out.push(updateEntry(file,text));}return packageZip(out);}
export function photoTiles(count){if(count===1)return [[0,0,1200,900]];if(count===2)return [[0,0,598,900],[602,0,598,900]];if(count===3)return [[0,0,598,900],[602,0,598,448],[602,452,598,448]];if(count===4)return [[0,0,598,448],[602,0,598,448],[0,452,598,448],[602,452,598,448]];return [];}
async function imageFromFile(f){if(f.size>10*1024*1024)throw Error('แต่ละภาพต้องไม่เกิน 10 MB');const url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('อ่านรูปไม่ได้'));r.readAsDataURL(f);});return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('เปิดรูปไม่ได้ กรุณาใช้ JPG/PNG/WebP'));im.src=url;});}
export function mountCollage(host,draft){
 host.innerHTML=`<label class="field"><span>เลือกภาพ 1–4 ภาพ (ไม่เกิน 10 MB/ภาพ)</span><input type="file" multiple accept="image/jpeg,image/png,image/webp"></label>
 <p role="status" class="sub" data-message></p>
 <p class="sub">ลากภาพเพื่อจัดตำแหน่ง • หมุนล้อเมาส์เพื่อซูมตรงจุดที่ชี้ • มือถือใช้สองนิ้วถ่างหรือหุบเพื่อซูม</p>
 <div data-tools style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0" hidden>
 <div data-pick style="display:flex;flex-wrap:wrap;gap:5px" aria-label="เลือกภาพ"></div>
 <button type="button" class="btn" data-zoom-out aria-label="ซูมออก">−</button>
 <button type="button" class="btn" data-zoom-in aria-label="ซูมเข้า">+</button>
 <button type="button" class="btn" data-reset>คืนค่าภาพนี้</button>
 <span data-scale class="sub" aria-live="polite"></span></div>
 <canvas width="1200" height="900" tabindex="0" aria-label="พรีวิวภาพกิจกรรม ลากเพื่อเลื่อน หมุนล้อหรือกดบวกและลบเพื่อซูม ใช้ลูกศรเพื่อเลื่อนภาพที่เลือก" style="width:100%;height:auto;max-width:700px;display:block;outline:1px solid #9db9c9;user-select:none;touch-action:auto"></canvas>`;
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d'),msg=host.querySelector('[data-message]'),tools=host.querySelector('[data-tools]'),pick=host.querySelector('[data-pick]'),scale=host.querySelector('[data-scale]');
 let sequence=0,selected=0;
 const tiles=()=>photoTiles(draft.images.length);
 function draw(){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,900);
  for(const [i,tile] of tiles().entries()){
   const [x,y,w,h]=tile,p=draft.images[i],r=cropRect(p,tile);
   ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(p.image,r.left,r.top,r.width,r.height);ctx.restore();
  }
  if(!draft.images.length){ctx.fillStyle='#456477';ctx.font='32px sans-serif';ctx.textAlign='center';ctx.fillText('เลือกภาพเพื่อดูตัวอย่าง',600,450);}
  const p=draft.images[selected];scale.textContent=p?`ภาพ ${selected+1} · ${Math.round(p.zoom*100)}%`:'';
  host.querySelector('[data-zoom-out]').disabled=!p||p.zoom<=1;
  host.querySelector('[data-zoom-in]').disabled=!p||p.zoom>=3;
 }
 function select(i){selected=i;for(const b of pick.querySelectorAll('button')){const on=Number(b.dataset.image)===i;b.classList.toggle('primary',on);b.setAttribute('aria-pressed',String(on));}const p=draft.images[i];scale.textContent=p?`ภาพ ${i+1} · ${Math.round(p.zoom*100)}%`:'';}
 const gestures=bindCropGestures(canvas,{tiles,photos:()=>draft.images,change:draw,select});
 function controls(){
  selected=Math.min(selected,Math.max(0,draft.images.length-1));
  tools.hidden=!draft.images.length;tools.style.display=draft.images.length?'flex':'none';
  canvas.style.touchAction=draft.images.length?'none':'auto';canvas.style.cursor=draft.images.length?'grab':'default';
  pick.innerHTML=draft.images.map((_,i)=>`<button type="button" class="btn" data-image="${i}">ภาพ ${i+1}</button>`).join('');
  pick.querySelectorAll('button').forEach(b=>b.onclick=()=>{select(Number(b.dataset.image));draw();});
  select(selected);draw();
 }
 function zoomBy(f){const p=draft.images[selected],t=tiles()[selected];if(!p||!t)return;zoomCrop(p,t,p.zoom*f,{x:t[0]+t[2]/2,y:t[1]+t[3]/2});draw();}
 host.querySelector('[data-zoom-in]').onclick=()=>zoomBy(1.15);
 host.querySelector('[data-zoom-out]').onclick=()=>zoomBy(1/1.15);
 host.querySelector('[data-reset]').onclick=()=>{const p=draft.images[selected];if(p){Object.assign(p,{zoom:1,x:0,y:0});draw();}};
 canvas.addEventListener('keydown',e=>{
  const p=draft.images[selected],t=tiles()[selected];if(!p||!t)return;
  const step=e.shiftKey?40:10,dirs={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  if(e.key in dirs){e.preventDefault();moveCrop(p,t,...dirs[e.key]);draw();}
  else if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();zoomBy(e.key==='-'?1/1.15:1.15);}
 });
 host.querySelector('input[type=file]').onchange=async e=>{
  const id=++sequence,fs=[...e.target.files];if(!fs.length)return;
  if(fs.length>4){msg.textContent='เลือกได้ไม่เกิน 4 ภาพ';return;}
  msg.textContent='กำลังอ่านภาพ…';
  try{const imgs=await Promise.all(fs.map(imageFromFile));if(id!==sequence)return;gestures.clear();draft.images=imgs.map(image=>({image,zoom:1,x:0,y:0}));selected=0;controls();msg.textContent='แสดงภาพตัวอย่างแล้ว • ลากและซูมบนภาพได้ทันที';}catch(err){if(id===sequence)msg.textContent=err.message;}
 };
 controls();
 return async()=>{if(!draft.images.length)throw Error('กรุณาแนบภาพอย่างน้อย 1 ภาพ');draw();return new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('สร้างภาพไม่ได้')),'image/jpeg',.92));};
}
export async function photoDoc(data,d,imageBlob){const result=await createPhotoDocx({kind:data.kind==='scout'?'scout':data.kind,imageBlob,activity:d.photoActivity||d.activity||data.label,date:d.photoDate,place:d.place,details:d.photoDetails,advisor1:d.advisor1,advisor2:d.advisor2});return result.blob;}
export async function exportBook(data,d,imageBlob){const files=[{name:'01_cover.docx',blob:await coverDoc(data,d)},...await buildBookWorkbooks(data,d,activityLabels[data.kind]),{name:'04_photos.docx',blob:await photoDoc(data,d,imageBlob)}];const entries=[];for(const f of files)entries.push(entry(f.name,new Uint8Array(await f.blob.arrayBuffer())));entries.push(entry('README.txt',enc.encode('SchoolHub 1.9.2\nOrder: 01 cover, 02 schedule, 03 assessment page(s), 04 photos.\nConfidential student records. Use scripts/export-book-pdf.py locally to convert these original Office files into a single PDF; never upload this ZIP to a public conversion website.\n')));return packageZip(entries);}

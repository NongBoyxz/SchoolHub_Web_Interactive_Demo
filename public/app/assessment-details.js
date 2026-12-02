// Resh-result-only, room-scoped assessment details. All data comes from the existing admin API.
const statuses=[['all','ทั้งหมด'],['ผ','ผ่าน'],['มผ','ไม่ผ่าน'],['รอประเมิน','รอประเมิน']];
const text=v=>String(v??'');
const normalized=v=>text(v).normalize('NFC').toLocaleLowerCase('th').replace(/\s+/g,'');
export const studentName=s=>[s.prefix,s.first_name,s.last_name].filter(Boolean).join(' ');
export function filterAssessmentStudents(students,status='all',query=''){
 const q=normalized(query);
 return students.filter(s=>(status==='all'||s.result===status)&&(!q||normalized(studentName(s)).includes(q)||normalized(s.student_no).includes(q)));
}
export function assessmentCounts(students){return {all:students.length,'ผ':students.filter(s=>s.result==='ผ').length,'มผ':students.filter(s=>s.result==='มผ').length,'รอประเมิน':students.filter(s=>s.result==='รอประเมิน').length};}
let active=null;
export function closeAssessmentDetails(){active?.close();}
function el(tag,cls='',value=''){const e=document.createElement(tag);if(cls)e.className=cls;if(value)e.textContent=value;return e;}
export function openAssessmentDetails({room,params,activityLabel,load,clubName,trigger,mount,roomList,onUserClose}){
 closeAssessmentDetails();
 const p=new URLSearchParams(params);p.set('room_id',String(room.id));
 if(!mount?.isConnected||!roomList?.isConnected||roomList.parentNode!==mount)throw Error('ไม่พบพื้นที่แสดงรายละเอียด');
 // Use the normal document flow: no dialog, overlay, shadow root or inline style.
 const panel=el('section','assessment-detail-panel');panel.id='assessment-detail-panel';panel.setAttribute('aria-labelledby','assessment-detail-heading');
 const frame=el('div','sh-result-frame'),header=el('div','sh-result-header'),heading=el('div'),title=el('h2','','รายละเอียดผลประเมิน — ม.'+room.grade+'/'+room.room_no);title.id='assessment-detail-heading';title.tabIndex=-1;
 heading.append(title,el('p','sh-result-muted',`${activityLabel} · ปีการศึกษา ${p.get('year')} · ภาคเรียน ${p.get('term')}`));
 const closeButton=el('button','sh-result-close','กลับไปยังรายชื่อห้อง');closeButton.type='button';header.append(heading,closeButton);
 const body=el('div','sh-result-body'),message=el('div','sh-result-message','กำลังโหลดรายละเอียด…');message.setAttribute('role','status');message.setAttribute('aria-live','polite');body.append(message);frame.append(header,body);panel.append(frame);
 // Retain the room list and its handlers, but show only one view at a time.
 mount.prepend(panel);
 roomList.hidden=true;
 let controller=null,timer=null,closed=false,request=0;
 const handle={close(){if(closed)return;closed=true;request++;controller?.abort();clearTimeout(timer);if(panel.parentNode===mount)panel.remove();roomList.hidden=false;if(active===handle)active=null;if(trigger?.isConnected){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest'});}}};
 active=handle;closeButton.onclick=()=>{handle.close();onUserClose?.();};
 function reveal(){try{title.focus({preventScroll:true});panel.scrollIntoView({block:'start',behavior:'auto'});}catch{}}
 reveal();
 function render(report){
  const students=report.students;if(!Array.isArray(students))throw Error('ระบบไม่ได้ส่งรายชื่อนักเรียนกลับมา');
  const counts=assessmentCounts(students);body.replaceChildren();
  if(!report.configured)body.append(el('p','sh-result-warning','ยังไม่ได้ตั้งปฏิทินครบ 20 สัปดาห์ จึงยังไม่สรุปผล แต่สามารถตรวจสอบรายชื่อและหมายเหตุที่บันทึกไว้ได้'));
  const summary=el('div','sh-result-summary');const filters=el('div','sh-result-filters');const searchLabel=el('label','sh-result-field','ค้นหาชื่อ–นามสกุล หรือเลขประจำตัว');const search=el('input');search.type='search';search.placeholder='พิมพ์ชื่อหรือเลขประจำตัว';searchLabel.append(search);const statusLabel=el('label','sh-result-field','แสดงผล');const select=el('select');for(const [value,label] of statuses){const option=el('option','',`${label} (${counts[value]})`);option.value=value;select.append(option);}select.value='all';statusLabel.append(select);filters.append(searchLabel,statusLabel);
  for(const [key,label] of statuses){const item=el('div','sh-result-stat');item.append(el('span','',label),el('strong','',String(counts[key])));summary.append(item);}
  const counter=el('p','sh-result-muted');counter.setAttribute('role','status');const results=el('div','sh-result-results');body.append(summary,filters,counter,results);
  const club=p.get('kind')==='club';const headings=['เลขประจำตัว','ชื่อ–นามสกุล',...(club?['ชุมนุม']:[]),'มา/สาย','บันทึกแล้ว','ผล','เหตุผล / หมายเหตุ'];
  function draw(){const rows=filterAssessmentStudents(students,select.value,search.value);counter.textContent=`แสดง ${rows.length} จาก ${students.length} คน`;results.replaceChildren();if(!rows.length){results.append(el('p','sh-result-empty',students.length?'ไม่พบรายชื่อที่ตรงกับตัวกรอง':'ไม่มีนักเรียนในห้องนี้'));return;}
   const table=el('table','sh-result-table'),thead=el('thead'),head=el('tr');for(const h of headings){const th=el('th','',h);th.scope='col';head.append(th);}thead.append(head);const tbody=el('tbody');
   for(const s of rows){const tr=el('tr');const values=[s.student_no,studentName(s),...(club?[clubName(s.club_id)]:[]),`${s.attended??0}/20`,`${s.recorded??0}/20`,s.result,s.assessment_reason||'—'];for(const [i,value] of values.entries()){const td=el('td');td.dataset.label=headings[i];if(i===values.length-2){const badge=el('span','sh-result-badge',value==='ผ'?'ผ่าน':value==='มผ'?'ไม่ผ่าน':value||'—');badge.dataset.result=value;td.append(badge);}else{td.append(el('span','',text(value)||'—'));}if(i===values.length-1&&s.assessment_note)td.append(el('p','sh-result-note',s.assessment_note));tr.append(td);}tbody.append(tr);}
   table.append(thead,tbody);results.append(table);
  }const redraw=()=>{try{draw();}catch(e){showError(e);}};search.oninput=redraw;select.onchange=redraw;draw();
 }
 function showError(e){
  body.replaceChildren(message);message.replaceChildren(el('p','',`โหลดรายละเอียดไม่สำเร็จ: ${e?.message||'ไม่สามารถเชื่อมต่อระบบได้'}`));message.setAttribute('role','alert');const retry=el('button','btn','ลองอีกครั้ง');retry.type='button';retry.onclick=fetchDetails;message.append(retry);
 }
 async function fetchDetails(){const id=++request;controller?.abort();controller=new AbortController();const signal=controller.signal;body.replaceChildren(message);message.textContent='กำลังโหลดรายละเอียด…';message.setAttribute('role','status');let timeout=false;timer=setTimeout(()=>{timeout=true;controller.abort();},20000);
  try{const report=await load('assessment/overview?'+p,{signal});if(!closed&&id===request){render(report);}}
  catch(e){if(closed||id!==request)return;showError(timeout?Error('ใช้เวลานานเกินไป กรุณาลองใหม่'):e);}
  finally{if(id===request)clearTimeout(timer);}
 }
 // If a browser extension suppresses the panel, provide a separate back button
 // so the user can always restore the original room list.
 const visibilityCheck=()=>{if(closed||!panel.isConnected)return;const rect=frame.getBoundingClientRect();if(rect.width<2||rect.height<2||getComputedStyle(frame).visibility==='hidden'){const warning=el('p','warning-box','หน้ารายละเอียดถูกซ่อนโดยการตั้งค่าเบราว์เซอร์หรือส่วนขยาย กรุณาลองปิดตัวบล็อกเนื้อหาเฉพาะเว็บไซต์นี้แล้วเปิดใหม่');warning.setAttribute('role','alert');const back=el('button','btn','กลับไปยังรายชื่อห้อง');back.type='button';back.onclick=()=>{handle.close();onUserClose?.();};warning.append(document.createElement('br'),back);panel.before(warning);const oldClose=handle.close;handle.close=()=>{warning.remove();oldClose();};}};
 requestAnimationFrame(visibilityCheck);
 void fetchDetails();return handle;
}

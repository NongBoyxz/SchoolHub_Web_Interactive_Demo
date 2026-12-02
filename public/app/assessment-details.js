import {assessmentDetailStyles} from './assessment-details-style.js?v=1.10.2';
// Read-only, room-scoped assessment details. All data comes from the existing admin API.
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
export function openAssessmentDetails({room,params,activityLabel,load,clubName,trigger}){
 closeAssessmentDetails();
 const p=new URLSearchParams(params);p.set('room_id',String(room.id));
 const host=el('schoolhub-assessment-overlay');const shadow=host.attachShadow({mode:'open'});const styles=el('style');styles.textContent=assessmentDetailStyles;shadow.append(styles);
 const dialog=el('dialog','assessment-detail-dialog');dialog.id='assessment-detail-dialog';dialog.setAttribute('aria-labelledby','assessment-detail-heading');
 const frame=el('div','ad-frame'),header=el('header','ad-header'),heading=el('div'),title=el('h2','','รายละเอียดผลประเมิน — ม.'+room.grade+'/'+room.room_no);title.id='assessment-detail-heading';
 heading.append(title,el('p','ad-muted',`${activityLabel} · ปีการศึกษา ${p.get('year')} · ภาคเรียน ${p.get('term')}`));
 const closeButton=el('button','ad-close','ปิด');closeButton.type='button';closeButton.setAttribute('aria-label','ปิดรายละเอียดผลประเมิน');header.append(heading,closeButton);
 const body=el('div','ad-body'),message=el('div','ad-message','กำลังโหลดรายละเอียด…');message.setAttribute('role','status');message.setAttribute('aria-live','polite');body.append(message);frame.append(header,body);dialog.append(frame);shadow.append(dialog);document.body.append(host);
 let controller=null,timer=null,closed=false,request=0;
 const handle={close(){if(closed)return;closed=true;request++;controller?.abort();clearTimeout(timer);if(dialog.open&&typeof dialog.close==='function')dialog.close();host.remove();if(active===handle){active=null;document.body.classList.remove('assessment-detail-open');}if(trigger?.isConnected)trigger.focus({preventScroll:true});}};
 active=handle;closeButton.onclick=()=>handle.close();dialog.addEventListener('cancel',e=>{e.preventDefault();handle.close();});dialog.addEventListener('close',()=>handle.close());
 document.body.classList.add('assessment-detail-open');
 try{dialog.showModal();}catch{dialog.setAttribute('open','');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.classList.add('ad-fallback');}
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();handle.close();}if(e.key==='Tab'&&dialog.classList.contains('ad-fallback')){const nodes=[...dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')];const current=shadow.activeElement;if(e.shiftKey&&current===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}else if(!e.shiftKey&&current===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}}});
 closeButton.focus();
 function render(report){
  const students=report.students;if(!Array.isArray(students))throw Error('ระบบไม่ได้ส่งรายชื่อนักเรียนกลับมา');
  const counts=assessmentCounts(students);body.replaceChildren();
  if(!report.configured)body.append(el('p','ad-warning','ยังไม่ได้ตั้งปฏิทินครบ 20 สัปดาห์ จึงยังไม่สรุปผล แต่สามารถตรวจสอบรายชื่อและหมายเหตุที่บันทึกไว้ได้'));
  const summary=el('div','ad-summary');const filters=el('div','ad-filters');const searchLabel=el('label','ad-field','ค้นหาชื่อ–นามสกุล หรือเลขประจำตัว');const search=el('input');search.type='search';search.placeholder='พิมพ์ชื่อหรือเลขประจำตัว';searchLabel.append(search);const statusLabel=el('label','ad-field','แสดงผล');const select=el('select');for(const [value,label] of statuses){const option=el('option','',`${label} (${counts[value]})`);option.value=value;select.append(option);}select.value='all';statusLabel.append(select);filters.append(searchLabel,statusLabel);
  for(const [key,label] of statuses){const item=el('div','ad-stat');item.append(el('span','',label),el('strong','',String(counts[key])));summary.append(item);}
  const counter=el('p','ad-muted');counter.setAttribute('role','status');const results=el('div','ad-results');body.append(summary,filters,counter,results);
  const club=p.get('kind')==='club';const headings=['เลขประจำตัว','ชื่อ–นามสกุล',...(club?['ชุมนุม']:[]),'มา/สาย','บันทึกแล้ว','ผล','เหตุผล / หมายเหตุ'];
  function draw(){const rows=filterAssessmentStudents(students,select.value,search.value);counter.textContent=`แสดง ${rows.length} จาก ${students.length} คน`;results.replaceChildren();if(!rows.length){results.append(el('p','ad-empty',students.length?'ไม่พบรายชื่อที่ตรงกับตัวกรอง':'ไม่มีนักเรียนในห้องนี้'));return;}
   const table=el('table','ad-table'),thead=el('thead'),head=el('tr');for(const h of headings){const th=el('th','',h);th.scope='col';head.append(th);}thead.append(head);const tbody=el('tbody');
   for(const s of rows){const tr=el('tr');const values=[s.student_no,studentName(s),...(club?[clubName(s.club_id)]:[]),`${s.attended??0}/20`,`${s.recorded??0}/20`,s.result,s.assessment_reason||'—'];for(const [i,value] of values.entries()){const td=el('td');td.dataset.label=headings[i];if(i===values.length-2){const badge=el('span','ad-badge',value==='ผ'?'ผ่าน':value==='มผ'?'ไม่ผ่าน':value||'—');badge.dataset.result=value;td.append(badge);}else{td.append(el('span','',text(value)||'—'));}if(i===values.length-1&&s.assessment_note)td.append(el('p','ad-note',s.assessment_note));tr.append(td);}tbody.append(tr);}
   table.append(thead,tbody);results.append(table);
  }search.oninput=draw;select.onchange=draw;draw();
 }
 async function fetchDetails(){const id=++request;controller?.abort();controller=new AbortController();const signal=controller.signal;body.replaceChildren(message);message.textContent='กำลังโหลดรายละเอียด…';message.setAttribute('role','status');let timeout=false;timer=setTimeout(()=>{timeout=true;controller.abort();},20000);
  try{const report=await load('assessment/overview?'+p,{signal});if(!closed&&id===request)render(report);}
  catch(e){if(closed||id!==request)return;message.replaceChildren(el('p','',`โหลดรายละเอียดไม่สำเร็จ: ${timeout?'ใช้เวลานานเกินไป กรุณาลองใหม่':e.message||'ไม่สามารถเชื่อมต่อระบบได้'}`));message.setAttribute('role','alert');const retry=el('button','btn','ลองอีกครั้ง');retry.type='button';retry.onclick=fetchDetails;message.append(retry);}
  finally{if(id===request)clearTimeout(timer);}
 }
 void fetchDetails();return handle;
}

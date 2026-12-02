import {parseRoute,formatRoute,allowedRoute} from './router.js?v=1.10.6';
import {openAssessmentDetails,closeAssessmentDetails} from './assessment-details.js?v=1.10.6';
import {icon} from './icons.js?v=1.10.0';
import {isMilitaryClub,militaryYear} from './assessment-policy.js?v=1.10.0';
import {activityLabels,downloadFile,coverDoc,mountCollage,photoDoc,exportBook,bookWarnings} from './activity-book.js?v=1.10.0';
import {readSchoolImport,readSchoolClubImport} from './xlsx-reader.js?v=1.10.0';
import {buildActivityForms} from './form-xlsx.js?v=1.10.0';
import {mountPhotoReport} from './photo-report.js?v=1.10.0';
// SchoolHub Live v1.10.6 — role-scoped teacher Excel import; no student data in static assets.
const root=document.querySelector('#root'), modal=document.querySelector('#modal'), toastElement=document.querySelector('#toast');
const state={user:null,tab:'dashboard',students:[],clubs:[],rooms:[],users:[],teacher_rooms:[],teacher_clubs:[],dashboard:null,roomBreakdown:[],formOptions:null,studentTotal:0,audit:[],removalHistory:{items:[],total:0,page:1,page_size:50},removalHistoryPage:1,archived:[],importHistory:[],importDraft:null,clubImportDraft:null,clubImportHistory:[],allowedClubs:[],community:{room_id:'',date:'',term:1,items:[],dates:[]},attendance:{scout:{room_id:'',date:'',term:1},room:{id:'',date:'',term:1},club:{id:'',date:'',term:1}},page:1,query:'',roomFilter:'',clubFilter:'',busy:false};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const allAdmin=()=>['super_admin','admin'].includes(state.user?.role);
const canUseImport=()=>allAdmin()||(state.user?.role==='teacher'&&Number(state.user.can_import_excel)===1);
const canClubImport=()=>allAdmin()||(state.user?.role==='teacher'&&Number(state.user.can_import_club_excel)===1);
const canClubSync=()=>allAdmin()||(state.user?.role==='teacher'&&Number(state.user.can_import_club_excel)===1&&Number(state.user.can_sync_club_excel)===1);
const canUseSync=()=>allAdmin()||(state.user?.role==='teacher'&&Number(state.user.can_import_excel)===1&&Number(state.user.can_sync_excel)===1);
const currentRole=()=>({super_admin:'Super Admin',admin:'Admin',teacher:'Teacher'}[state.user?.role]||'');
const overviewSelection={activity:'club',year:0,term:2,room:''};
let routeLoading=false,pendingRoute=null,lastRoute='',routeLeaveGuard=null;
const permittedTab=tab=>allowedRoute(tab,{admin:allAdmin(),studentImport:canUseImport(),clubImport:canClubImport()});
function attendanceRouteConfig(tab){return tab==='community-attendance'?state.community:tab==='attendance-scout'?state.attendance.scout:tab==='attendance-room'?state.attendance.room:tab==='attendance-club'?state.attendance.club:null;}
function currentRoute(){const tab=state.tab;let p={};
 if(tab==='dashboard'&&allAdmin())p=overviewSelection;
 else if(tab.startsWith('book-')){const b=bookSelection[tab.split('-')[1]]||{};p={target:b.id,term:b.term};}
 else if(attendanceRouteConfig(tab)){const c=attendanceRouteConfig(tab);p={target:c.room_id||c.id,term:c.term,date:c.date};}
 else if(tab==='calendar')p=calendarSelection;
 else if(tab==='students')p={room:state.roomFilter,club:state.clubFilter,page:state.page};
 else if(tab==='archived')p={page:state.page};
 else if(tab==='club-transfer')p={room:transferFilters.room,club:transferFilters.club,unassigned:transferFilters.unassigned?'1':'0',page:state.page};
 return formatRoute(tab,p);
}
function syncRoute(mode='push'){if(!state.user||pendingRoute)return;const hash=currentRoute();if(location.hash!==hash){try{history[mode==='replace'?'replaceState':'pushState'](null,'',hash);}catch(e){console.warn('SchoolHub URL update:',e);}}lastRoute=hash;}
function applyRoute(hash){const {tab,params:p}=parseRoute(hash);state.tab=permittedTab(tab);state.page=1;state.query='';state.roomFilter='';state.clubFilter='';
 if(state.tab==='dashboard'){Object.assign(overviewSelection,{activity:p.activity||'club',year:Number(p.year)||0,term:Number(p.term)||2,room:allAdmin()?p.room||'':''});}
 else if(state.tab.startsWith('book-')){bookSelection[state.tab.split('-')[1]]={id:p.target||'',term:Number(p.term)||2};}
 else if(attendanceRouteConfig(state.tab)){const c=attendanceRouteConfig(state.tab);if(['community-attendance','attendance-scout'].includes(state.tab))c.room_id=p.target||'';else c.id=p.target||'';c.term=Number(p.term)||1;c.date=p.date||'';}
 else if(state.tab==='calendar')calendarSelection={year:Number(p.year)||2569,term:Number(p.term)||2};
 else if(state.tab==='students'){state.roomFilter=p.room||'';state.clubFilter=p.club||'';state.page=Number(p.page)||1;}
 else if(state.tab==='archived')state.page=Number(p.page)||1;
 else if(state.tab==='club-transfer'){Object.assign(transferFilters,{q:'',room:p.room||'',club:p.club||'',unassigned:p.unassigned==='1'});state.page=Number(p.page)||1;}
}
function restoreRoute(){if(!state.user)return;const hash=location.hash;if(routeLeaveGuard?.()&&!confirm('ยังไม่ได้บันทึกรายละเอียด ต้องการเปลี่ยนหน้าหรือไม่?')){history.pushState(null,'',lastRoute||currentRoute());return;}
 if(routeLoading){pendingRoute={hash};return;}applyRoute(hash);void loadTab(false,true);}
window.addEventListener('hashchange',restoreRoute);
window.addEventListener('beforeunload',event=>{if(routeLeaveGuard?.()){event.preventDefault();event.returnValue='';}});
const schoolName='โรงเรียนเทพศาลาประชาสรรค์';
const brandMark=(extra='')=>`<img class="school-mark ${extra}" src="/assets/school-logo.png" alt="ตราโรงเรียนเทพศาลาประชาสรรค์"/>`;
const clubName=id=>state.clubs.find(x=>x.id===id)?.name||'ยังไม่กำหนด';
const roomName=id=>{const r=state.rooms.find(x=>x.id===id);return r?`ม.${r.grade}/${r.room_no}`:'—';};
const getForm = form => Object.fromEntries(new FormData(form).entries());
function notify(message){toastElement.textContent=message;toastElement.className='show';setTimeout(()=>{if(toastElement.textContent===message)toastElement.className='';},3600);}
async function api(path,options={}){
 const response=await fetch('/api/'+path,{credentials:'same-origin',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});
 const data=await response.json().catch(()=>({error:'ระบบไม่สามารถตอบกลับได้ กรุณาลองใหม่'}));
 if(!response.ok){if(response.status===401&&state.user){state.user=null;renderLogin();}throw Object.assign(new Error(data.error||'เกิดข้อผิดพลาด'),{status:response.status,code:data.code});}
 return data;
}
const post=(path,body)=>api(path,{method:'POST',body:JSON.stringify(body)});
const patch=(path,body)=>api(path,{method:'PATCH',body:JSON.stringify(body)});
const loading=html=>{closeAssessmentDetails();document.body.classList.remove('schoolhub-menu-open');root.innerHTML=html||'<div class="center-loading"><span class="spinner"></span> กำลังโหลดข้อมูล…</div>';};
function htmlField(name,label,value='',opts={}){
 const required=opts.required===false?'':'required';
 if(opts.type==='select')return `<label class="field"><span>${esc(label)}</span><select name="${esc(name)}" ${required}>${opts.items.map(i=>`<option value="${esc(i.id)}" ${String(i.id)===String(value)?'selected':''}>${esc(i.label)}</option>`).join('')}</select></label>`;
 return `<label class="field"><span>${esc(label)}</span><input name="${esc(name)}" type="${opts.type||'text'}" value="${esc(value)}" maxlength="${opts.max||120}" placeholder="${esc(opts.placeholder||'')}" ${required} ${opts.min?`min="${opts.min}"`:''}></label>`;
}
function showModal(title,content,onSubmit,options={}){
 document.querySelector('#modal-heading').textContent=title;
 document.querySelector('#modal-content').innerHTML=`<form id="modal-form" class="stack">${content}<div class="modal-actions"><button type="button" class="btn" id="modal-cancel">ยกเลิก</button><button type="submit" class="btn ${options.danger?'danger-action':'primary'}">${esc(options.submitText||'บันทึกข้อมูล')}</button></div></form>`;
 document.querySelector('#modal-cancel').onclick=()=>modal.close();
 const form=document.querySelector('#modal-form');
 form.onsubmit=async e=>{e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;
   try{await onSubmit(getForm(form),form);modal.close();notify(options.successText||'บันทึกเรียบร้อยแล้ว');await loadTab(true);}catch(err){notify(err.message);submit.disabled=false;}
 };
 modal.showModal();
}
document.querySelector('#modal-close').innerHTML=icon('close');
document.querySelector('#modal-close').onclick=()=>modal.close();
function renderLogin(setup=false,loadError=''){
 routeLeaveGuard=null;pendingRoute=null;
 closeAssessmentDetails();
 document.body.classList.remove('schoolhub-menu-open');
 bookImages.clear();
 state.user=null;
 root.innerHTML=`<div class="login-bg"><main class="login-panel">
   <div class="brand brand-login">${brandMark()}<span><span class="school-title">${schoolName}</span><small class="brand-subtitle">SchoolHub Live</small></span></div>

   <h1 style="margin-top:22px">${setup?'ตั้งค่า Super Admin ครั้งแรก':'เข้าสู่ระบบ SchoolHub'}</h1>
   <p class="sub" style="margin-top:5px">${setup?'กรุณาติดต่อผู้ดูแลระบบเพื่อรับรหัสตั้งค่าครั้งแรก':'สำหรับครูและผู้ดูแลระบบของโรงเรียนเทพศาลาประชาสรรค์เท่านั้น'}</p>
   <form id="login-form">
     ${setup?htmlField('setupToken','รหัสตั้งค่าระบบครั้งแรก'):''}
     ${setup?htmlField('display_name','ชื่อผู้ดูแลระบบ'):''}
     ${htmlField('username','ชื่อผู้ใช้','',{max:50})}
     ${htmlField('password',setup?'รหัสผ่านอย่างน้อย 12 ตัว':'รหัสผ่าน','',{type:'password',max:128})}
     <button class="btn primary" style="width:100%;margin-top:9px" type="submit">${setup?'สร้างบัญชี Super Admin':'เข้าสู่ระบบ'} ${icon('right')}</button>
     <div class="auth-error" id="auth-error">${esc(loadError)}</div>
   </form><p class="login-footer">ระบบข้อมูลจริง • ห้ามใช้บัญชีร่วมกัน • ข้อมูลนักเรียนไม่อยู่ใน HTML</p>
  
 </main></div>`;
 const f=document.querySelector('#login-form');f.onsubmit=async e=>{e.preventDefault();const d=getForm(f), btn=f.querySelector('button');btn.disabled=true;
   try {if(setup){await post('setup',{setupToken:d.setupToken,display_name:d.display_name,username:d.username,password:d.password});notify('สร้าง Super Admin แล้ว กรุณาเข้าสู่ระบบ');renderLogin();}
   else{const r=await post('auth/login',{username:d.username,password:d.password});state.user=r.user;applyRoute(location.hash);await loadTab(false,true);}}
   catch(err){document.querySelector('#auth-error').textContent=/BOOTSTRAP_TOKEN|Cloudflare|D1|SQL|binding|migration/i.test(err.message)?'ระบบยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ':err.message;btn.disabled=false;}
 };
}
function passwordDialog(){
 const content=`${htmlField('old_password','รหัสผ่านเดิม','',{type:'password',max:128})}${htmlField('new_password','รหัสผ่านใหม่ (อย่างน้อย 12 ตัว)','',{type:'password',max:128})}`;
 showModal('เปลี่ยนรหัสผ่าน',content,async p=>{await post('auth/change-password',p);state.user=null;renderLogin();notify('เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบใหม่');});
}
function navItem(key,ico,label){return `<button class="nav-btn ${state.tab===key?'active':''}" data-tab="${key}"><span class="nav-icon">${icon(ico)}</span><span class="nav-label">${esc(label)}</span></button>`;}
function shell(content){
 if(!state.user)return;syncRoute('replace');
 const bookKeys=kind=>['cover','schedule','assessment','photos','export'].map(page=>`book-${kind}-${page}`);
 const groups=[
  {ico:'students',label:'นักเรียนและห้องเรียน',keys:['attendance-room','students','rooms',...(canUseImport()?['import']:[]),...(allAdmin()?['archived']:[]),'export','forms']},
  {ico:'club',label:'ชุมนุม',keys:['attendance-club','clubs','club-transfer',...(canClubImport()?['club-import']:[]),...bookKeys('club')]},
  {ico:'service',label:'บำเพ็ญประโยชน์',keys:['community-attendance',...bookKeys('community')]},
  {ico:'scout',label:'ลูกเสือ (ม.1–3)',keys:['attendance-scout',...bookKeys('scout')]},
  ...(allAdmin()?[{ico:'settings',label:'ตั้งค่าระบบ',keys:['calendar','users','audit']}]:[])
 ];
 const tabs={students:['students','รายชื่อนักเรียน'],rooms:['school','ห้องเรียน'],import:['upload','นำเข้านักเรียน'],archived:['archive','นักเรียนที่นำออก'],clubs:['club','รายชื่อชุมนุม'],
 'club-transfer':['move','ย้ายชุมนุม'],'club-import':['upload','นำเข้าสมาชิก'],forms:['clipboard','แบบฟอร์มกิจกรรมอื่น'],export:['download','ส่งออกรายชื่อ CSV'],users:['lock','บัญชีและสิทธิ์'],audit:['history','ประวัติการแก้ไข'],
 'photo-club':['photo','ภาพประกอบชุมนุม'],'photo-community':['photo','ภาพประกอบบำเพ็ญ'],'attendance-room':['attendance','เช็กชื่อตามห้อง'],'attendance-club':['attendance','เช็กชื่อชุมนุม'],'community-attendance':['attendance','เช็กชื่อบำเพ็ญประโยชน์']};
 Object.assign(tabs,{'calendar':['calendar','ปฏิทินกลาง 20 สัปดาห์'],'attendance-scout':['attendance','เช็กชื่อลูกเสือ']});
 for(const kind of Object.keys(activityLabels))for(const [page,ico,label] of [['cover','document','1. หน้าปกกิจกรรม'],['schedule','calendar','2. ตารางจัดกิจกรรม'],['assessment','clipboard','3. แบบประเมิน'],['photos','photo','4. ภาพประกอบ'],['export','download','ส่งออกเอกสารทั้งเล่ม']])tabs[`book-${kind}-${page}`]=[ico,label];
 const nav=navItem('dashboard','dashboard','ภาพรวม')+groups.map(group=>`<details class="nav-group" ${group.keys.includes(state.tab)?'open':''}><summary><span class="nav-summary-label">${icon(group.ico)}<span>${esc(group.label)}</span></span></summary><div class="nav-children">${group.keys.map(key=>navItem(key,...tabs[key])).join('')}</div></details>`).join('');
 root.innerHTML=`<div class="app-layout"><aside class="sidebar" id="sidebar"><div class="sidebar-head"><div class="brand brand-sidebar">${brandMark()}<span><span class="school-title">${schoolName}</span><small class="brand-subtitle">SchoolHub Live v1.10.6</small></span></div></div>
 <nav class="nav" aria-label="เมนูหลัก">${nav}</nav>
 <div class="sidebar-foot"><strong>${esc(state.user.display_name)}</strong><p class="sub">${esc(currentRole())}</p><button id="change-password">เปลี่ยนรหัสผ่าน</button><button id="logout">ออกจากระบบ</button></div></aside>
 <button class="nav-backdrop" id="nav-backdrop" aria-label="ปิดเมนู" hidden></button>
 <div class="main"><header class="topbar"><div class="row"><button id="menu-toggle" class="btn mobile-header" aria-label="เปิดเมนู" aria-controls="sidebar" aria-expanded="false">${icon('menu')}</button><div><h1>${schoolName} <span class="muted mini">/ SchoolHub</span></h1><p class="sub">ปีการศึกษา 2569</p></div></div><div class="user-block"><button id="quick-attendance" class="btn" type="button">${icon('check')} เช็กชื่อ</button><span class="role-pill">${esc(currentRole())}</span><div class="avatar">${esc(state.user.display_name.charAt(0))}</div></div></header>
 <main class="page">${content}<p class="footer-note">SchoolHub v1.10.6 — ระบบข้อมูลจริงบน D1 • ใช้งานตามสิทธิ์บัญชี • ไม่มีข้อมูลนักเรียนฝังในหน้าเว็บ</p></main></div></div>`;
 document.body.classList.remove('schoolhub-menu-open');
 const menu=root.querySelector('#menu-toggle'),sidebar=root.querySelector('#sidebar'),backdrop=root.querySelector('#nav-backdrop');
 function setMenu(open,focus=false){sidebar.classList.toggle('open',open);backdrop.hidden=!open;menu.setAttribute('aria-expanded',String(open));document.body.classList.toggle('schoolhub-menu-open',open);if(focus)menu.focus();}
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(routeLeaveGuard?.()&&!confirm('ยังไม่ได้บันทึกรายละเอียด ต้องการเปลี่ยนหน้าหรือไม่?'))return;state.tab=b.dataset.tab;state.page=1;if(state.tab==='dashboard')overviewSelection.room='';setMenu(false);loadTab();});
 root.querySelector('#quick-attendance').onclick=()=>{if(routeLeaveGuard?.()&&!confirm('ยังไม่ได้บันทึกรายละเอียด ต้องการเปลี่ยนหน้าหรือไม่?'))return;state.tab=state.rooms.length?'attendance-room':state.clubs.length?'attendance-club':'community-attendance';loadTab();};
 root.querySelector('#change-password').onclick=()=>passwordDialog();
 root.querySelector('#logout').onclick=async()=>{try{await post('auth/logout',{});}catch{}state.user=null;history.replaceState(null,'','#/dashboard');renderLogin();};
 menu.onclick=()=>setMenu(!sidebar.classList.contains('open'));
 backdrop.onclick=()=>setMenu(false,true);
 root.onkeydown=e=>{if(e.key==='Escape'&&sidebar.classList.contains('open'))setMenu(false,true);};
 root.querySelectorAll('.table-wrap table').forEach(table=>{const heads=[...table.querySelectorAll('thead th')].map(th=>th.textContent.trim());table.querySelectorAll('tbody tr').forEach(tr=>[...tr.children].forEach((td,i)=>{if(td.tagName==='TD'&&!td.hasAttribute('data-label'))td.setAttribute('data-label',heads[i]||'');}));});
}
const title=(heading,sub,actions='')=>`<div class="page-heading"><div><h2>${heading}</h2><p class="sub">${sub}</p></div><div class="actions">${actions}</div></div>`;
const table=(headers,rows)=>`<div class="card" style="padding:0"><div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${headers.length}" class="empty">ยังไม่มีรายการ</td></tr>`}</tbody></table></div></div>`;
function renderDashboard(){const d=state.dashboard||{},total=Number(d.students)||0,unassigned=Number(d.unassigned_clubs)||0,pct=total?100*unassigned/total:0;const stats=[['student','นักเรียนในขอบเขต',d.students],['club','ชุมนุม',d.clubs],['school','ห้องเรียน',d.rooms],['teacher','ครูที่ใช้งาน',d.teachers??'—']];
 shell(`${title('ภาพรวมโรงเรียน','ข้อมูลล่าสุดจากฐานข้อมูล D1 • โรงเรียนเทพศาลาประชาสรรค์')}
 <div class="kpis">${stats.map(([ico,label,n])=>`<div class="card kpi"><div class="symbol">${icon(ico)}</div><p class="sub">${label}</p><div class="number">${n??0}</div></div>`).join('')}</div>
 <section class="card section stack"><div class="row between"><h3>นักเรียนที่ยังไม่มีชุมนุม</h3><strong>${pct.toFixed(1)}%</strong></div><div class="row between"><span><strong>${unassigned.toLocaleString('th-TH')}</strong> / ${total.toLocaleString('th-TH')} คน</span><button class="btn" id="unassigned-goto">${icon('move')} จัดชุมนุม</button></div><progress class="club-progress" value="${unassigned}" max="${Math.max(1,total)}" aria-label="สัดส่วนนักเรียนที่ยังไม่มีชุมนุม"></progress><p class="sub">นับเฉพาะนักเรียนที่ยังใช้งานในขอบเขตบัญชี และไม่มีชุมนุมที่กำหนดในทะเบียน</p></section>
 <section class="card section stack"><div class="row between"><h3>จำนวนนักเรียนแยกตามห้องเรียน</h3><span class="tag neutral">${state.roomBreakdown.length} ห้องในขอบเขต</span></div>
 <div class="room-summary-grid">${state.roomBreakdown.map(r=>`<div class="room-summary"><strong>ม.${r.grade}/${r.room_no}</strong><span>${Number(r.students).toLocaleString('th-TH')} คน</span></div>`).join('')||'<p class="sub">ยังไม่มีห้องเรียนที่ได้รับมอบหมาย</p>'}</div></section>
 ${allAdmin()?'<section class="card section stack" id="assessment-overview"></section>':''}<div class="split section"><section class="card stack"><h3>เริ่มจัดการข้อมูล</h3><p class="sub">ข้อมูลถูกบันทึกในฐานข้อมูลจริง ไม่หายเมื่อรีเฟรช</p>
   <div class="actions"><button class="btn primary" data-goto="students">จัดการนักเรียน ${icon('right')}</button><button class="btn" data-goto="clubs">ดูชุมนุม</button><button class="btn" data-goto="export">ส่งออก CSV</button></div></section>
   <section class="card stack"><h3>ขอบเขตของเวอร์ชันนี้</h3><p class="sub">${icon('check')} ล็อกอิน • D1 • นักเรียน/ชุมนุม • นำเข้า Excel • เช็กชื่อบำเพ็ญประโยชน์รายวัน • ประวัติ</p><p class="sub">ปฏิทินกลาง 20 สัปดาห์ • เช็กชื่อชุมนุม/บำเพ็ญ/ลูกเสือ • ประเมินผล 80%</p></section></div>`);
 root.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.goto;loadTab();});
 root.querySelector('#unassigned-goto').onclick=()=>{Object.assign(transferFilters,{q:'',room:'',club:'',unassigned:true});state.page=1;state.tab='club-transfer';loadTab();};
 if(allAdmin())mountAssessmentOverview(root.querySelector('#assessment-overview'));
}
function selectRoomOptions(placeholder='ทุกห้อง',id=''){return `<option value="">${esc(placeholder)}</option>`+state.rooms.map(r=>`<option value="${esc(r.id)}" ${String(id)===String(r.id)?'selected':''}>ม.${r.grade}/${r.room_no} (${r.year})</option>`).join('');}
function selectClubOptions(placeholder='ทุกชุมนุม',id=''){return `<option value="">${esc(placeholder)}</option>`+state.clubs.filter(c=>c.active).map(c=>`<option value="${esc(c.id)}" ${String(id)===String(c.id)?'selected':''}>${esc(c.name)} ${c.capacity?`(${c.members}/${c.capacity})`:''}</option>`).join('');}
function renderStudents(){const rows=state.students.map(s=>`<tr><td><strong>${s.roll_no??'<span class="tag warning" title="ไม่มีเลขที่ในทะเบียนต้นฉบับ">ยังไม่ระบุ</span>'}</strong></td><td><strong>${esc(s.student_no)}</strong></td><td>${esc(s.prefix+' '+s.first_name+' '+s.last_name)}</td><td>ม.${s.grade}/${s.room_no}</td><td>${esc(s.club_name||'ยังไม่มีชุมนุม')}</td><td><span class="tag neutral">v${s.version}</span></td>
  <td><div class="actions">${s.can_edit_personal?`<button class="btn small" data-edit-student="${esc(s.id)}">แก้ไข</button>`:''}${allAdmin()?`<button class="btn small danger" data-archive="${esc(s.id)}">นำออก</button>`:''}</div></td></tr>`).join('');
 shell(`${title('ข้อมูลนักเรียน','ค้นหา เพิ่ม และแก้ไขข้อมูลนักเรียน โดยบันทึกข้อมูลจริง',`<button class="btn primary" id="add-student" ${!state.rooms.length?'disabled':''}>+ เพิ่มนักเรียน</button>`)}
 <div class="card"><div class="filters"><input id="search" aria-label="ค้นหานักเรียน" placeholder="ค้นหาจากชื่อ เลขประจำตัว…" value="${esc(state.query)}"/><select id="room-filter" aria-label="เลือกห้อง">${selectRoomOptions('ทุกห้อง',state.roomFilter)}</select><select id="club-filter" aria-label="เลือกชุมนุม">${selectClubOptions('ทุกชุมนุม',state.clubFilter)}</select><button id="apply-filter" class="btn primary">ค้นหา</button></div>
 <p class="sub" role="status" aria-live="polite"><strong>พบ ${Number(state.studentTotal).toLocaleString('th-TH')} คน</strong>${state.query?' จากคำค้นหา “'+esc(state.query)+'”':''} • แสดงหน้าละ 50 รายการ • เลขประจำตัวซ้ำไม่สามารถบันทึกได้</p></div>
 <div class="section">${table(['เลขที่','เลขประจำตัว','ชื่อ–นามสกุล','ห้อง','ชุมนุม','เวอร์ชัน','จัดการ'],rows)}</div>
 <div class="row between section"><p class="sub">หน้า ${state.page} / ${Math.max(1,Math.ceil(state.studentTotal/50))} • ผลลัพธ์ทั้งหมด ${Number(state.studentTotal).toLocaleString('th-TH')} คน</p><div class="actions"><button class="btn" id="prev-page" ${state.page===1?'disabled':''}>${icon('left')} ก่อนหน้า</button><button class="btn" id="next-page" ${state.page*50>=state.studentTotal?'disabled':''}>หน้าถัดไป ${icon('right')}</button></div></div>`);
 root.querySelector('#add-student').onclick=()=>studentDialog();
 root.querySelector('#apply-filter').onclick=()=>{state.query=root.querySelector('#search').value.trim();state.roomFilter=root.querySelector('#room-filter').value;state.clubFilter=root.querySelector('#club-filter').value;state.page=1;loadTab();};
 root.querySelector('#search').onkeydown=e=>{if(e.key==='Enter')root.querySelector('#apply-filter').click();};
 root.querySelector('#prev-page').onclick=()=>{state.page=Math.max(1,state.page-1);loadTab();};
 root.querySelector('#next-page').onclick=()=>{state.page++;loadTab();};
 root.querySelectorAll('[data-edit-student]').forEach(b=>b.onclick=()=>studentDialog(state.students.find(s=>s.id===b.dataset.editStudent)));
 root.querySelectorAll('[data-archive]').forEach(b=>b.onclick=()=>archiveDialog(state.students.find(s=>s.id===b.dataset.archive)));
}
function archiveDialog(student){
 if(!allAdmin())return;
 const fullName=`${student.prefix} ${student.first_name} ${student.last_name}`.trim();
 const fields=`<div class="warning-box"><strong>นำออกจากรายการใช้งาน (Soft Delete)</strong><p class="sub">${esc(fullName)} • เลขประจำตัว ${esc(student.student_no)} • ${esc(roomName(student.room_id))}</p>
 <p class="mini">ข้อมูลนักเรียน ชุมนุม และประวัติจะยังอยู่ใน D1 และสามารถกู้คืนผ่านเมนูรายการนักเรียนที่นำออกได้</p></div>
 ${htmlField('reason','เหตุผลการนำออก (อย่างน้อย 5 ตัวอักษร)','',{max:200})}
 <label class="checkbox-inline"><input type="checkbox" name="confirm_archive" required/><span>ยืนยันนำออกจากรายการใช้งาน</span></label>`;
 showModal('ยืนยันนำออกจากรายการ',fields,async p=>{
   if(String(p.reason||'').trim().length<5)throw new Error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษร');
   await post('students/'+student.id+'/archive',{version:student.version,reason:p.reason});
 });
}
function restoreDialog(student){
 if(!allAdmin())return;
 const fields=`<div class="banner"><strong>กู้คืนนักเรียน</strong><p class="sub">${esc(student.prefix+' '+student.first_name+' '+student.last_name)} • ${esc(student.student_no)}</p>
 <p class="mini">นักเรียนจะกลับสู่ห้องและชุมนุมเดิม โดยระบบจะเก็บประวัติการนำออก/กู้คืนไว้</p></div>
 ${student.club_id?capacityOverrideFields('อนุญาตกู้คืนเกินโควตาชุมนุมเดิม (Admin เท่านั้น)'):''}
 <label class="checkbox-inline"><input type="checkbox" name="confirm_restore" required/><span>ยืนยันกู้คืนข้อมูลนักเรียน</span></label>`;
 showModal('กู้คืนนักเรียน',fields,async(p,form)=>{await post('students/'+student.id+'/restore',{version:student.version,reason:p.reason||'',override_capacity:!!form.querySelector('[name=override_capacity]:checked')});});
 activateOverrideValidation();
}
function renderArchived(){
 const rows=state.archived.map(s=>`<tr><td><strong>${esc(s.student_no)}</strong></td><td>${esc(s.prefix+' '+s.first_name+' '+s.last_name)}</td>
 <td>ม.${s.grade}/${s.room_no}</td><td>${esc(s.archived_by_name)}</td><td>${esc(new Date(s.archived_at).toLocaleString('th-TH'))}</td>
 <td class="reason-cell">${esc(s.reason)}</td><td><button class="btn small primary" data-restore="${esc(s.id)}">กู้คืน</button></td></tr>`).join('');
 shell(`${title('รายการนักเรียนที่นำออก','สำหรับ Admin และ Super Admin เท่านั้น • ยังเก็บข้อมูลและประวัติอยู่ในฐานข้อมูล', '<button class="btn" id="back-to-students">← กลับหน้ารายชื่อ</button>')}
 <div class="card"><div class="filters"><input id="archive-search" placeholder="ค้นหาชื่อหรือเลขประจำตัว…" aria-label="ค้นหารายการที่นำออก" value="${esc(state.query)}"/><button class="btn primary" id="search-archives">ค้นหา</button></div>
 <p class="sub">นำออกแบบ Soft Delete ไม่ลบประวัติ • เลขประจำตัวเดิมยังถูกสงวนไว้ • คืนข้อมูลผ่านปุ่มกู้คืน</p></div>
 <div class="section">${table(['เลขประจำตัว','ชื่อ–นามสกุล','ห้อง','นำออกโดย','วันเวลา','เหตุผล','จัดการ'],rows)}</div>
 <div class="row between section"><p class="sub">หน้า ${state.page}</p><div class="actions"><button class="btn" id="archive-prev" ${state.page===1?'disabled':''}>${icon('left')} ก่อนหน้า</button><button class="btn" id="archive-next" ${state.archived.length<50?'disabled':''}>หน้าถัดไป ${icon('right')}</button></div></div>`);
 root.querySelector('#back-to-students').onclick=()=>{state.tab='students';state.page=1;state.query='';loadTab();};
 root.querySelector('#search-archives').onclick=()=>{state.query=root.querySelector('#archive-search').value.trim();state.page=1;loadTab();};
 root.querySelector('#archive-search').onkeydown=e=>{if(e.key==='Enter')root.querySelector('#search-archives').click();};
 root.querySelector('#archive-prev').onclick=()=>{state.page=Math.max(1,state.page-1);loadTab();};
 root.querySelector('#archive-next').onclick=()=>{state.page++;loadTab();};
 root.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>restoreDialog(state.archived.find(s=>s.id===b.dataset.restore)));
}
function capacityOverrideFields(label='Admin: อนุญาตเพิ่มเกินโควตา'){
 return `<div class="override-area"><label class="checkbox-inline"><input type="checkbox" name="override_capacity"/><span>${esc(label)}</span></label>
 ${htmlField('reason','เหตุผลกรณีเกินโควตา','',{required:false,max:200})}
 <p class="reason-help" id="override-reason-help">${icon('warning')} หากติ๊กอนุญาตเพิ่มเกินโควตา ต้องกรอกเหตุผลอย่างน้อย 5 ตัวอักษร</p></div>`;
}
function activateOverrideValidation(){
 const checkbox=modal.querySelector('[name=override_capacity]'),reason=modal.querySelector('[name=reason]');
 if(!checkbox||!reason)return;
 const update=()=>{reason.required=checkbox.checked;reason.minLength=checkbox.checked?5:0;};
 checkbox.addEventListener('change',update);update();
}
function studentDialog(student){
 const editing=!!student,optsRooms=state.rooms.map(r=>({id:r.id,label:`ม.${r.grade}/${r.room_no}`}));
 const overrideFields=(!editing && allAdmin())
   ? capacityOverrideFields()
   : '';
 const fields=`<div class="grid2">${htmlField('student_no','เลขประจำตัวนักเรียน',student?.student_no||'')}${htmlField('prefix','คำนำหน้า',student?.prefix||'นาย',{required:false})}
 ${htmlField('first_name','ชื่อ',student?.first_name||'')}${htmlField('last_name','นามสกุล',student?.last_name||'')}
 ${htmlField('roll_no','เลขที่ในห้อง (ว่างได้ หากยังไม่ยืนยัน)',student?.roll_no??'',{type:'number',min:1,required:false,max:3})}
 ${htmlField('room_id','ห้องเรียน',student?.room_id||optsRooms[0]?.id,{type:'select',items:optsRooms})}</div>
 ${!editing?htmlField('club_id','ชุมนุมเริ่มต้น','',{type:'select',items:[{id:'',label:'ยังไม่เลือกชุมนุม'},...state.clubs.filter(c=>c.active).map(c=>({id:c.id,label:c.name}))],required:false}):''}
 ${overrideFields}
 <p class="form-note">${editing?'ครูประจำชั้นแก้ข้อมูลส่วนตัวได้ทันที แต่การย้ายห้อง/เปลี่ยนสถานะเป็นสิทธิ์ Admin':'การเพิ่มสมาชิกชุมนุมต้องไม่เกินโควตาที่ตั้งไว้'}</p>`;
 showModal(editing?'แก้ไขข้อมูลนักเรียน':'เพิ่มนักเรียนใหม่',fields,async(p,form)=>{
   if(editing)await patch('students/'+student.id,{...p,version:student.version});
   else await post('students',{...p,club_id:p.club_id||null,override_capacity:!!form.querySelector('[name=override_capacity]:checked')});
 });
 activateOverrideValidation();
 if(editing){
  // A classroom transfer must never carry the old classroom's roll number.
  const form=modal.querySelector('#modal-form');
  const room=form.querySelector('[name=room_id]'),roll=form.querySelector('[name=roll_no]');
  room.addEventListener('change',()=>{roll.value=room.value===student.room_id?(student.roll_no??''):'';});
 }
}
const transferFilters={q:'',room:'',club:'',unassigned:false};
function renderClubTransfer(){
 const f=transferFilters,rows=state.students.map(s=>`<tr><td>${esc(s.student_no)}</td><td>${esc(displayStudentName(s))}</td><td>ม.${s.grade}/${s.room_no} (${s.year})</td><td>${esc(s.club_name||'ยังไม่มีชุมนุม')}</td><td><button type="button" class="btn small" data-transfer="${esc(s.id)}">${icon('move')} ${s.club_id?'ย้ายชุมนุม':'จัดชุมนุม'}</button></td></tr>`).join('');
 shell(`${title('ย้ายชุมนุม','จัดชุมนุมให้นักเรียนและย้ายสมาชิกตามสิทธิ์เดิม • บันทึกประวัติทุกครั้ง')}<section class="card stack"><div class="filters"><input id="transfer-q" aria-label="ค้นหานักเรียน" placeholder="ชื่อ / เลขประจำตัว" value="${esc(f.q)}"><select id="transfer-room" aria-label="ห้องเรียน">${selectRoomOptions('ทุกห้อง',f.room)}</select><select id="transfer-club" aria-label="ชุมนุม">${selectClubOptions('ทุกชุมนุม',f.club)}</select><label class="checkbox-inline"><input id="transfer-unassigned" type="checkbox" ${f.unassigned?'checked':''}> เฉพาะนักเรียนที่ยังไม่มีชุมนุม</label><button id="transfer-search" class="btn primary">${icon('search')} ค้นหา</button></div><p class="sub">พบ ${state.studentTotal} คน • หน้า ${state.page} / ${Math.max(1,Math.ceil(state.studentTotal/50))}</p></section><div class="section">${table(['เลขประจำตัว','ชื่อ–นามสกุล','ห้อง','ชุมนุมปัจจุบัน','จัดการ'],rows)}</div><div class="actions section"><button id="transfer-prev" class="btn" ${state.page<=1?'disabled':''}>${icon('left')} ก่อนหน้า</button><button id="transfer-next" class="btn" ${state.page*50>=state.studentTotal?'disabled':''}>ถัดไป ${icon('right')}</button></div>`);
 const q=id=>root.querySelector('#'+id);const sync=()=>q('transfer-club').disabled=q('transfer-unassigned').checked;sync();q('transfer-unassigned').onchange=sync;
 q('transfer-search').onclick=()=>{Object.assign(f,{q:q('transfer-q').value.trim(),room:q('transfer-room').value,club:q('transfer-club').value,unassigned:q('transfer-unassigned').checked});state.page=1;loadTab();};q('transfer-q').onkeydown=e=>{if(e.key==='Enter')q('transfer-search').click();};q('transfer-prev').onclick=()=>{state.page--;loadTab();};q('transfer-next').onclick=()=>{state.page++;loadTab();};root.querySelectorAll('[data-transfer]').forEach(b=>b.onclick=()=>transferDialog(state.students.find(s=>s.id===b.dataset.transfer)));
}
function transferDialog(student){
 const choices=[{id:'',label:'ยังไม่สังกัดชุมนุม'},...state.clubs.filter(c=>c.active&&c.year===student.year).map(c=>({id:c.id,label:`${c.name} (${c.capacity?c.members+'/'+c.capacity:'ไม่จำกัด'})`}))];
 const fields=`<p class="sub">${esc(student.prefix+' '+student.first_name+' '+student.last_name)} • ${esc(roomName(student.room_id))}</p>
 ${htmlField('club_id','เลือกชุมนุมใหม่',student.club_id||'',{type:'select',items:choices,required:false})}
 ${allAdmin()?capacityOverrideFields('อนุญาตเพิ่มเกินโควตา (Admin เท่านั้น)'):htmlField('reason','หมายเหตุการย้าย (ถ้ามี)','',{required:false})}
 <p class="form-note">ระบบย้ายชุมนุมทันทีและเก็บประวัติ • สมาชิกชุมนุมเดิมจะถูกนำออกอัตโนมัติ</p>`;
 showModal('เปลี่ยนชุมนุม',fields,async(p,form)=>{
   await post('memberships',{student_id:student.id,club_id:p.club_id||null,version:student.version,reason:p.reason||'',override_capacity:!!form.querySelector('[name=override_capacity]:checked')});
 });
 activateOverrideValidation();
}
function renderClubs(){const rows=state.clubs.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${c.year}</td><td>${c.members}</td><td>${c.capacity??'ไม่จำกัด'}</td><td><span class="tag ${c.active?'':'warning'}">${c.active?(c.capacity&&c.members>=c.capacity?'เต็ม / จำกัด':'เปิดใช้งาน'):'ปิดใช้งาน'}</span></td><td>${allAdmin()?`<button class="btn small" data-edit-club="${esc(c.id)}">แก้ไข</button>`:'—'}</td></tr>`).join('');
 shell(`${title('ชุมนุม','จำนวนสมาชิกอ่านจากฐานข้อมูลจริง และตรวจโควตาก่อนเพิ่ม',allAdmin()?'<button class="btn primary" id="add-club">+ เพิ่มชุมนุม</button>':'')}${table(['ชื่อชุมนุม','ปี','สมาชิก','จำนวนสูงสุด','สถานะ','จัดการ'],rows)}`);
 if(allAdmin()){
  root.querySelector('#add-club').onclick=()=>clubDialog();
  root.querySelectorAll('[data-edit-club]').forEach(b=>b.onclick=()=>clubDialog(state.clubs.find(c=>c.id===b.dataset.editClub)));
 }
}
function clubDialog(club){const editing=!!club;
 const fields=`${htmlField('name','ชื่อชุมนุม',club?.name||'')}
 <div class="grid2">${htmlField('year','ปีการศึกษา',club?.year||2569,{type:'number',min:2500})}${htmlField('capacity','จำนวนสูงสุด (ว่าง = ไม่จำกัด)',club?.capacity||'',{type:'number',required:false,min:1})}</div>
 ${editing?`<label class="checkbox-inline club-active-toggle"><input name="active" type="checkbox" ${club.active?'checked':''}/><span>เปิดใช้งานชุมนุม</span></label>`:''}`;
 showModal(editing?'แก้ไขชุมนุม':'เพิ่มชุมนุมใหม่',fields,async(p,form)=>{
  const value={name:p.name,year:Number(p.year),capacity:p.capacity?Number(p.capacity):null};
  if(editing){value.active=!!form.querySelector('[name=active]:checked');await patch('clubs/'+club.id,value);}
  else await post('clubs',value);
 });
}
function renderRooms(){const rows=state.rooms.map(r=>`<tr><td>ม.${r.grade}/${r.room_no}</td><td>${r.year}</td><td>${state.user.role==='teacher'?'รับผิดชอบ':'—'}</td><td><button class="btn small" data-room-members="${esc(r.id)}">ดูรายชื่อเรียงตามเลขที่ →</button></td></tr>`).join('');
 shell(`${title('ห้องเรียน','คลิกดูรายชื่อเพื่อแสดงเลขที่จริงตามทะเบียนของแต่ละห้อง')}${table(['ห้องเรียน','ปีการศึกษา','หน้าที่ของฉัน','รายชื่อ'],rows)}`);
 root.querySelectorAll('[data-room-members]').forEach(btn=>btn.onclick=()=>{state.roomFilter=btn.dataset.roomMembers;state.clubFilter='';state.query='';state.page=1;state.tab='students';loadTab();});
}
function renderExport(){shell(`${title('ส่งออกรายชื่อนักเรียน','ข้อมูลจริงจากฐานข้อมูล Cloudflare D1')}
 <div class="card stack"><h3>ดาวน์โหลดรายชื่อนักเรียน</h3><p class="sub">เปิดได้ด้วย Microsoft Excel โดยเลือกเข้ารหัส UTF-8 และมีการป้องกันสูตรอันตรายในเซลล์</p>
 <div class="actions"><button class="btn primary" id="export-csv">${icon('download')} ดาวน์โหลด CSV</button></div><div class="hint">ครูทั่วไปจะดาวน์โหลดได้เฉพาะนักเรียนในห้องหรือชุมนุมที่ได้รับมอบหมาย ผู้ดูแลระบบดาวน์โหลดได้ทั้งโรงเรียน</div></div>`);
 root.querySelector('#export-csv').onclick=async()=>{
  try{const r=await fetch('/api/export/students',{credentials:'same-origin'});if(!r.ok){throw new Error((await r.json()).error||'ดาวน์โหลดไม่สำเร็จ');}
    const blob=await r.blob(),obj=URL.createObjectURL(blob),a=document.createElement('a');a.href=obj;a.download='schoolhub-students.csv';a.click();URL.revokeObjectURL(obj);notify('ส่งออกรายชื่อเรียบร้อย');}
  catch(err){notify(err.message);}
 };
}
function renderUsers(){
 const active=state.users.filter(u=>Number(u.active)===1);
 const removed=state.users.filter(u=>Number(u.active)!==1);
 const canRemove=u=>state.user.role==='super_admin'&&u.id!==state.user.id;
 const rows=active.map(u=>`<tr><td><strong>${esc(u.display_name)}</strong><div class="sub">${esc(u.username)}</div></td><td>${esc(u.role)}</td><td>ใช้งาน</td><td>${u.role==='teacher'?`${state.teacher_rooms.filter(x=>x.user_id===u.id).length} ห้อง / ${state.teacher_clubs.filter(x=>x.user_id===u.id).length} ชุมนุม`:'—'}</td><td>${u.role==='teacher'?`${u.can_import_excel?icon('check')+' นำเข้า Excel':icon('blocked')+' ไม่อนุญาต'}${u.can_sync_excel?' • '+icon('check')+' ซิงก์':''} • ${u.can_import_club_excel?icon('check')+' ชุมนุม':icon('blocked')+' ชุมนุม'}${u.can_sync_club_excel?' • '+icon('check')+' ซิงก์ชุมนุม':''}`:'—'}</td><td><div class="account-actions">${u.role==='teacher'?`<button class="btn small" data-assign="${esc(u.id)}">กำหนดหน้าที่และสิทธิ์</button>`:''}${canRemove(u)?`<button class="btn small danger-outline" data-remove-user="${esc(u.id)}">ลบบัญชี</button>`:u.id===state.user.id?'บัญชีของคุณ':''}</div></td></tr>`).join('');
 const deletedRows=removed.map(u=>`<tr><td><strong>${esc(u.display_name)}</strong><div class="sub">${esc(u.username)}</div></td><td>${esc(u.role)}</td><td><span class="account-disabled">ลบออกจากการใช้งานแล้ว</span></td><td>${state.user.role==='super_admin'?`<button class="btn small" data-restore-user="${esc(u.id)}">กู้คืนบัญชี</button> <button class="btn small danger-outline" data-purge-user="${esc(u.id)}">ลบถาวร</button>`:'—'}</td></tr>`).join('');
 shell(`${title('บัญชีและสิทธิ์','สร้างบัญชีครู มอบหมายงาน และจัดการบัญชีผู้ใช้',`<button class="btn primary" id="add-user">+ สร้างบัญชี</button>`)}
 <div class="warning-box" style="margin-bottom:15px">การลบบัญชีทำได้เฉพาะ Super Admin • บัญชีที่นำออกจะเข้าสู่ระบบไม่ได้ทันที • ประวัติการทำงานเดิมยังคงอยู่</div>
 ${state.user.role==='super_admin'?`<div class="actions" style="margin-bottom:15px"><button class="btn" id="go-user-removal-history">${icon('history')} ดู/ลบประวัติการลบบัญชี</button></div>`:''}
 ${table(['ชื่อผู้ใช้','บทบาท','สถานะ','หน้าที่','สิทธิ์ Excel','จัดการ'],rows)}
 ${removed.length?`<details class="card removed-accounts"><summary>บัญชีที่นำออกแล้ว (${removed.length})</summary><p class="sub">กู้คืนบัญชีได้ หรือเลือก “ลบถาวร” เพื่อนำออกจากรายการและไม่ให้กู้คืนอีก (ประวัติและไฟล์สำรองเดิมอาจยังมีข้อมูลบัญชีเก่า)</p>${table(['ชื่อผู้ใช้','บทบาท','สถานะ','จัดการ'],deletedRows)}</details>`:''}`);
 root.querySelector('#add-user').onclick=()=>userDialog();
 if(state.user.role==='super_admin')root.querySelector('#go-user-removal-history').onclick=()=>{state.tab='audit';state.removalHistoryPage=1;loadTab();};
 root.querySelectorAll('[data-assign]').forEach(b=>b.onclick=()=>assignDialog(state.users.find(u=>u.id===b.dataset.assign)));
 root.querySelectorAll('[data-remove-user]').forEach(b=>b.onclick=()=>removeUserDialog(state.users.find(u=>u.id===b.dataset.removeUser)));
 root.querySelectorAll('[data-restore-user]').forEach(b=>b.onclick=()=>restoreUserDialog(state.users.find(u=>u.id===b.dataset.restoreUser)));
 root.querySelectorAll('[data-purge-user]').forEach(b=>b.onclick=()=>purgeRemovedUserDialog(state.users.find(u=>u.id===b.dataset.purgeUser)));
}
function removeUserDialog(user){
 if(!user||state.user.role!=='super_admin'||user.id===state.user.id)return;
 const fields=`<div class="warning-box">กำลังลบบัญชี <strong>${esc(user.display_name)}</strong> (${esc(user.username)})<br>ผู้ใช้นี้จะเข้าสู่ระบบไม่ได้ทันที และสิทธิ์/การมอบหมายทั้งหมดจะถูกเพิกถอน แต่ประวัติยังคงอยู่</div>
 ${htmlField('reason','เหตุผลในการลบบัญชี (อย่างน้อย 5 ตัวอักษร)','',{max:300})}
 ${htmlField('confirm_username',`พิมพ์ชื่อผู้ใช้ ${user.username} เพื่อยืนยัน`,'',{max:50})}`;
 showModal('ยืนยันลบบัญชีผู้ใช้',fields,async p=>post('users/'+encodeURIComponent(user.id)+'/remove',p),{danger:true,submitText:'ยืนยันลบบัญชี',successText:'ลบบัญชีออกจากการใช้งานแล้ว'});
}
function restoreUserDialog(user){
 if(!user||state.user.role!=='super_admin')return;
 const fields=`<div class="warning-box">กู้คืนบัญชี <strong>${esc(user.display_name)}</strong> (${esc(user.username)})<br>หลังจากกู้คืน ต้องกำหนดห้อง ชุมนุม และสิทธิ์นำเข้าใหม่ รหัสผ่านเดิมยังคงใช้ได้</div>
 ${htmlField('reason','เหตุผลในการกู้คืนบัญชี (อย่างน้อย 5 ตัวอักษร)','',{max:300})}
 ${htmlField('confirm_username',`พิมพ์ชื่อผู้ใช้ ${user.username} เพื่อยืนยัน`,'',{max:50})}`;
 showModal('ยืนยันกู้คืนบัญชี',fields,async p=>post('users/'+encodeURIComponent(user.id)+'/restore',p),{submitText:'ยืนยันกู้คืน',successText:'กู้คืนบัญชีแล้ว กรุณากำหนดสิทธิ์ใหม่'});
}

function purgeRemovedUserDialog(user){
 if(!user||state.user.role!=='super_admin'||Number(user.active)!==0)return;
 const fields=`<div class="warning-box">คุณกำลังลบ <strong>${esc(user.display_name)}</strong> (${esc(user.username)}) จากรายการ “บัญชีที่นำออกแล้ว” อย่างถาวร<br><strong>กู้คืนบัญชีนี้ไม่ได้อีก</strong> และชื่อผู้ใช้เดิมจะเปิดให้สร้างบัญชีใหม่ได้<br>ระบบจะเก็บบัญชีอ้างอิงที่ไม่เปิดเผยชื่อไว้เพื่อรักษาความถูกต้องของประวัติ แต่บันทึกเดิมและไฟล์สำรองอาจยังมีชื่อบัญชีเก่า</div>
 ${htmlField('reason','เหตุผลในการลบถาวร (อย่างน้อย 5 ตัวอักษร)','',{max:300})}
 ${htmlField('confirm_username',`พิมพ์ชื่อผู้ใช้ ${user.username} เพื่อยืนยัน`,'',{max:50})}
 ${htmlField('confirm','พิมพ์คำว่า ลบถาวร เพื่อยืนยัน','',{max:30})}`;
 showModal('ยืนยันลบบัญชีออกจากรายการอย่างถาวร',fields,async p=>post('users/'+encodeURIComponent(user.id)+'/purge',p),{danger:true,submitText:'ลบถาวร',successText:'ลบบัญชีออกจากรายการอย่างถาวรแล้ว'});
}

function userDialog(){const roleItems=[{id:'teacher',label:'ครู'},...(state.user.role==='super_admin'?[{id:'admin',label:'Admin'},{id:'super_admin',label:'Super Admin'}]:[])];
 const fields=`<div class="grid2">${htmlField('username','ชื่อผู้ใช้ (อังกฤษ 4 ตัวขึ้นไป)')}${htmlField('display_name','ชื่อ–นามสกุล')}</div>
 ${htmlField('password','รหัสผ่านอย่างน้อย 12 ตัว','',{type:'password',max:128})}${htmlField('role','บทบาท','teacher',{type:'select',items:roleItems})}
 <div class="warning-box mini">ผู้ใช้ใหม่ต้องเปลี่ยนรหัสผ่านในการดูแลบัญชีตามนโยบายโรงเรียน (ฟังก์ชันเปลี่ยนรหัสผ่านด้วยตนเองยังอยู่ในแผนถัดไป)</div>`;
 showModal('สร้างบัญชีผู้ใช้',fields,async p=>post('users',p));
}
function assignDialog(user){const ur=state.teacher_rooms.filter(x=>x.user_id===user.id).map(x=>x.room_id), uc=state.teacher_clubs.filter(x=>x.user_id===user.id).map(x=>x.club_id);
 const fields=`<p class="sub">${esc(user.display_name)}</p><strong>ห้องเรียนที่รับผิดชอบ</strong><div class="check-col">${state.rooms.map(r=>`<label><input name="room_ids" value="${esc(r.id)}" type="checkbox" ${ur.includes(r.id)?'checked':''}> ม.${r.grade}/${r.room_no}</label>`).join('')}</div>
 ${htmlField('club_id','ชุมนุมที่รับผิดชอบ (1 ชุมนุม)',uc[0]||'',{type:'select',items:[{id:'',label:'ยังไม่มอบหมาย'},...state.clubs.filter(c=>c.active).map(c=>({id:c.id,label:c.name}))],required:false})}
 <div class="card import-permission-card stack"><strong>${icon('lock')} สิทธิ์นำเข้า Excel สำหรับครูคนนี้</strong>
  <label class="checkbox-inline"><input name="can_import_excel" type="checkbox" ${user.can_import_excel?'checked':''}/> อนุญาตให้นำเข้า Excel (เฉพาะห้องที่มอบหมาย)</label>
  <label class="checkbox-inline"><input name="can_sync_excel" type="checkbox" ${user.can_sync_excel?'checked':''}/> อนุญาตซิงก์ทั้งห้อง (Soft Delete ผู้ที่ไม่อยู่ในไฟล์)</label>
  <label class="checkbox-inline"><input name="can_import_club_excel" type="checkbox" ${user.can_import_club_excel?'checked':''}/> อนุญาตนำเข้าสมาชิกชุมนุมที่รับผิดชอบ</label>
  <label class="checkbox-inline"><input name="can_sync_club_excel" type="checkbox" ${user.can_sync_club_excel?'checked':''}/> อนุญาตซิงก์สมาชิกชุมนุม (ถอนสมาชิกที่ไม่อยู่ในไฟล์)</label>
  <p class="reason-help">ซิงก์ทั้งห้องหรือชุมนุมอาจทำให้รายชื่อหายจากการแสดงผล โปรดเปิดสิทธิ์อย่างระมัดระวัง</p>
 </div>`;
 showModal('กำหนดหน้าที่และสิทธิ์ครู',fields,async(p,form)=>post('assignments',{
   user_id:user.id,room_ids:[...form.querySelectorAll('input[name=room_ids]:checked')].map(el=>el.value),
   club_ids:p.club_id?[p.club_id]:[],
   can_import_excel:!!form.querySelector('[name=can_import_excel]:checked'),
   can_sync_excel:!!form.querySelector('[name=can_sync_excel]:checked'),
   can_import_club_excel:!!form.querySelector('[name=can_import_club_excel]:checked'),
   can_sync_club_excel:!!form.querySelector('[name=can_sync_club_excel]:checked')
 }));
}
function renderAudit(){
 const rows=state.audit.map(x=>`<tr><td>${esc(new Date(x.at).toLocaleString('th-TH'))}</td><td>${esc(x.actor)}</td><td>${esc(x.action)}</td><td>${esc(x.entity_type)}</td><td title="${esc(x.entity_id)}">${esc(x.entity_id.slice(0,14))}</td></tr>`).join('');
 const isSuper=state.user.role==='super_admin';
 const history=state.removalHistory||{items:[],total:0,page:1,page_size:50};
 const removalRows=(history.items||[]).map(x=>{
   let d={};try{d=JSON.parse(x.details||'{}');}catch{}
   const username=String(d.username||x.current_username||'ไม่ทราบชื่อบัญชี');
   return `<tr><td>${esc(new Date(x.at).toLocaleString('th-TH'))}</td><td>${esc(username)}</td><td>${esc(d.display_name||'—')}</td><td>${esc(x.actor)}</td><td>${esc(d.reason||'—')}</td><td><button class="btn small danger-outline" data-purge-removal="${Number(x.id)}">ลบประวัตินี้</button></td></tr>`;
 }).join('');
 const removalPanel=isSuper?`<section class="card stack" style="margin-bottom:18px"><h3>${icon('trash')} ประวัติการลบบัญชี (${Number(history.total||0)} รายการ)</h3>
 <p class="sub">Super Admin สามารถลบประวัติการลบบัญชีเป็นรายรายการได้ การลบไม่เปลี่ยนสถานะบัญชี ไม่ลบประวัติอื่น และมีบันทึกยืนยันการล้างประวัติแยกต่างหาก</p>
 ${table(['วันที่ลบบัญชี','ชื่อผู้ใช้','ชื่อแสดง','ผู้ดำเนินการ','เหตุผลเดิม','จัดการ'],removalRows)}
 <div class="actions"><button class="btn small" id="removal-history-prev" ${history.page<=1?'disabled':''}>${icon('left')} ก่อนหน้า</button>
 <span class="sub">หน้า ${Number(history.page||1)} / ${Math.max(1,Math.ceil(Number(history.total||0)/50))}</span>
 <button class="btn small" id="removal-history-next" ${history.page*50>=history.total?'disabled':''}>ถัดไป ${icon('right')}</button></div></section>`:'';
 shell(`${title('ประวัติการแก้ไข','100 รายการล่าสุดจากฐานข้อมูล — ดูได้เฉพาะผู้ดูแล')}${removalPanel}${table(['วันเวลา','ผู้ดำเนินการ','การดำเนินการ','ประเภท','รหัสรายการ'],rows)}`);
 if(isSuper){
  root.querySelectorAll('[data-purge-removal]').forEach(b=>b.onclick=()=>purgeRemovalDialog(history.items.find(x=>Number(x.id)===Number(b.dataset.purgeRemoval))));
  root.querySelector('#removal-history-prev').onclick=()=>{state.removalHistoryPage=Math.max(1,state.removalHistoryPage-1);loadTab();};
  root.querySelector('#removal-history-next').onclick=()=>{state.removalHistoryPage++;loadTab();};
 }
}
function purgeRemovalDialog(entry){
 if(!entry||state.user.role!=='super_admin')return;
 let details={};try{details=JSON.parse(entry.details||'{}');}catch{}
 const username=String(details.username||entry.current_username||'ไม่ทราบชื่อบัญชี');
 const fields=`<div class="warning-box">คุณกำลังลบ <strong>ประวัติการลบบัญชี</strong> ของ <strong>${esc(username)}</strong> เมื่อ ${esc(new Date(entry.at).toLocaleString('th-TH'))}<br>การลบนี้ย้อนกลับไม่ได้จากหน้าเว็บ แต่ไม่ลบบัญชีและไม่ลบประวัติประเภทอื่น ระบบจะบันทึกว่า Super Admin ล้างประวัติรายการใด</div>
 ${htmlField('reason','เหตุผลในการลบประวัติ (อย่างน้อย 5 ตัวอักษร)','',{max:300})}
 ${htmlField('confirm','พิมพ์คำว่า ลบประวัติ เพื่อยืนยัน','',{max:20})}`;
 showModal('ยืนยันลบประวัติการลบบัญชี',fields,async p=>post('audit/user-removals/'+entry.id+'/purge',p),{danger:true,submitText:'ลบประวัติถาวร',successText:'ลบประวัติการลบบัญชีรายการนี้แล้ว'});
}
// SchoolHub v1.4 permission-gated XLSX/CSV import UI. File contents never enter GitHub.
function renderImport(){
 if(!canUseImport()){state.tab='dashboard';return renderDashboard();}
 if(state.rooms.length===0){shell(`${title('นำเข้า Excel','ยังไม่มีห้องเรียนที่สามารถนำเข้าได้')}<div class="card stack"><h3>ยังไม่ได้รับมอบหมายห้องเรียน</h3><p class="sub">ผู้ดูแลระบบต้องมอบหมายห้องเรียนให้บัญชีของคุณก่อน จึงจะนำเข้า Excel ได้</p></div>`);return;}
 const previous=(state.importHistory||[]).map(run=>`<tr><td>${esc(new Date(run.created_at).toLocaleString('th-TH'))}</td><td>${esc(roomName(run.room_id))}</td><td>${run.mode==='sync'?'ซิงก์ทั้งห้อง':'เพิ่ม/อัปเดต'}</td><td>${run.added}/${run.updated}/${run.archived}</td><td>${esc(run.actor)}</td></tr>`).join('');
 shell(`${title('นำเข้า Excel','เลือกห้องเรียนและตรวจสอบทุกการเปลี่ยนแปลงก่อนบันทึกลง D1')}
 <section class="card stack import-panel">
 <div class="row between"><h3>① เตรียมแบบฟอร์มรายชื่อนักเรียน</h3><a class="btn" href="/templates/SchoolHub_Import_v1.3.xlsx" download>${icon('download')} ดาวน์โหลดแบบฟอร์ม .xlsx</a></div>
 <p class="sub">รองรับไฟล์ .xlsx หรือ .csv ตามแบบฟอร์ม โรงเรียนเทพศาลาประชาสรรค์ • จำกัดไม่เกิน 120 คนต่อครั้ง • นำเข้าได้ครั้งละหนึ่งห้อง</p>
 <div class="warning-box mini">ไฟล์ต้นฉบับของโรงเรียนแต่ละชั้นมีรูปแบบแตกต่างกัน เวอร์ชันนี้ต้องจัดข้อมูลให้ตรงแบบฟอร์มก่อน ระบบจะไม่เดาชุมนุมที่สะกดต่างกัน และจะไม่อัปโหลดไฟล์ Excel ดิบไปยังเซิร์ฟเวอร์</div>
 <div class="grid2">
  <label class="field"><span>ห้องเรียนปลายทาง</span><select id="import-room" required>${state.rooms.map(r=>`<option value="${esc(r.id)}">ม.${r.grade}/${r.room_no} • ปี ${r.year}</option>`).join('')}</select></label>
  <label class="field"><span>วิธีกรอกข้อมูล</span><select id="import-source"><option value="file">เลือกไฟล์ Excel/CSV</option><option value="manual">พิมพ์ข้อมูลนักเรียนโดยตรง</option></select></label>
  <label class="field" id="import-file-wrap"><span>ไฟล์ Excel/CSV</span><input type="file" id="import-file" accept=".xlsx,.csv"/></label>
  <label class="field"><span>วิธีนำเข้า</span><select id="import-mode"><option value="merge">เพิ่ม/อัปเดตเท่านั้น (ไม่ลบคนที่ไม่อยู่ในไฟล์)</option>${canUseSync()?'<option value="sync">ซิงก์ทั้งห้อง (นำคนที่ไม่มีในไฟล์ออกแบบ Soft Delete)</option>':''}</select></label>
  <label class="field"><span>เหตุผล (จำเป็นเมื่อซิงก์หรืออนุญาตเกินโควตา)</span><input id="import-reason" maxlength="200" placeholder="กรุณากรอกอย่างน้อย 5 ตัวอักษร"/></label>
 </div>
 ${allAdmin()?'<label class="checkbox-inline"><input id="import-override" type="checkbox"/> Super Admin/Admin: อนุญาตเพิ่มเกินโควตาเมื่อมีเหตุผล</label>':'<div class="hint">ครูไม่สามารถเพิ่มสมาชิกเกินโควตาได้ หากชุมนุมเต็ม ให้ประสานผู้ดูแลระบบ</div>'}
 <p class="reason-help">กรณีซิงก์ทั้งห้อง${allAdmin()?'หรืออนุญาตเกินโควตา':''} ต้องกรอกเหตุผลอย่างน้อย 5 ตัวอักษร</p>
 <div id="import-manual-wrap" class="manual-area" hidden><h4>พิมพ์ทะเบียนนักเรียน (สูงสุด 120 คน)</h4><div id="import-manual-rows" class="manual-rows"></div><button type="button" class="btn" id="import-manual-add">+ เพิ่มแถว</button></div>
 <div class="actions"><button id="import-preview" class="btn primary">${icon('search')} ตรวจสอบข้อมูลก่อนนำเข้า</button><button id="import-reset" class="btn">ล้างพรีวิว</button></div>
 <div id="import-feedback" class="mini" role="status" aria-live="polite"></div>
 </section>
 <section class="section" id="import-result" hidden></section>
 <section class="card section stack"><h3>ประวัติการนำเข้าสำเร็จ (30 รายการล่าสุด)</h3>
 <div class="table-wrap"><table class="data-table"><thead><tr><th>วันที่</th><th>ห้อง</th><th>โหมด</th><th>เพิ่ม / แก้ / นำออก</th><th>ผู้ดำเนินการ</th></tr></thead><tbody>${previous||'<tr><td colspan="5" class="empty">ยังไม่มีการนำเข้า</td></tr>'}</tbody></table></div></section>`);
 const $=id=>root.querySelector('#'+id),clear=()=>{$('import-result').hidden=true;$('import-result').innerHTML='';state.importDraft=null;};
 const switchSource=()=>{const manual=$('import-source').value==='manual';$('import-file-wrap').hidden=manual;$('import-manual-wrap').hidden=!manual;clear();};
 $('import-source').onchange=switchSource;
 $('import-manual-add').onclick=()=>{addManualEntry($('import-manual-rows'),'student');clear();};
 $('import-manual-rows').addEventListener('input',clear);
 $('import-manual-rows').addEventListener('click',e=>{if(e.target.closest('button'))clear();});
 addManualEntry($('import-manual-rows'),'student');switchSource();
 ['import-file','import-room','import-mode','import-reason','import-override'].forEach(id=>$(id)?.addEventListener('change',clear));
 $('import-reset').onclick=()=>{clear();$('import-file').value='';$('import-feedback').textContent='ล้างข้อมูลพรีวิวแล้ว';};
 $('import-preview').onclick=async()=>{
  const button=$('import-preview'),file=$('import-file').files[0];clear();
  if($('import-source').value==='file'&&!file){$('import-feedback').textContent='กรุณาเลือกไฟล์ก่อน';return;}
  button.disabled=true;$('import-feedback').textContent='กำลังอ่านไฟล์และตรวจสอบกับฐานข้อมูล…';
  try{
   const rows=$('import-source').value==='manual'?getManualEntries($('import-manual-rows'),'student'):await readSchoolImport(file);
   const payload={rows,room_id:$('import-room').value,mode:$('import-mode').value,
     reason:$('import-reason').value.trim(),override_capacity:!!$('import-override')?.checked};
   const result=await post('import/preview',payload);
   state.importDraft={payload,preview_hash:result.preview_hash};
   renderImportPreview(result);
   $('import-feedback').textContent=`ตรวจสอบข้อมูล ${rows.length} แถว • พบข้อผิดพลาด ${result.summary.errors} รายการ`;
  }catch(e){$('import-feedback').textContent='เกิดข้อผิดพลาด: '+e.message;notify(e.message);}finally{button.disabled=false;}
 };
}
// Make every import problem traceable to the exact student and spreadsheet row.
// The same error data is used for the on-screen list and downloadable report.
function importIssueLabel(issue){
 const line=Number(issue.line)||0;
 const number=String(issue.student_no||'').trim();
 const student=String(issue.student_name||'').trim();
 return {line:line>0?`แถว ${line}`:'ทั้งไฟล์',number:number||'ไม่ระบุเลขประจำตัว',student:student||'ไม่ระบุชื่อ',detail:String(issue.detail||'ไม่ระบุสาเหตุ')};
}
function downloadImportErrors(data){
 const issues=Array.isArray(data.errors)?data.errors:[];
 const protect=value=>{const s=String(value??'');return /^[\s]*[=+\-@\t\r]/.test(s)?`'${s}`:s;};
 const cell=value=>`"${protect(value).replaceAll('"','""')}"`;
 const lines=[['แถวใน Excel','เลขประจำตัว','ชื่อ-นามสกุล','สาเหตุ','นักเรียนที่เกี่ยวข้อง'].map(cell).join(',')];
 for(const e of issues){
  const detail=importIssueLabel(e);
  const related=(e.related_students||[]).map(x=>`${x.line?`แถว ${x.line} `:''}${x.student_no||'—'} ${x.student_name||'—'}`).join(' / ');
  lines.push([detail.line,detail.number,detail.student,detail.detail,related].map(cell).join(','));
 }
 const blob=new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download=`SchoolHub_Import_Errors_${String(data.room?.id||'room').replace(/[^a-zA-Z0-9_-]/g,'_')}.csv`;
 document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderImportPreview(data){
 const container=root.querySelector('#import-result');container.hidden=false;
 const label={add:'เพิ่มใหม่',update:'ปรับปรุง',unchanged:'ไม่เปลี่ยน',archive:'นำออก (Soft Delete)',error:'ผิดพลาด'};
 const summary=data.summary,items=Array.isArray(data.items)?data.items:[],issues=Array.isArray(data.errors)?data.errors:[];
 const hasRowErrors=items.some(x=>x.action==='error');
 const rows=items.map((r,index)=>`<tr id="import-row-${index}" data-import-action="${esc(r.action)}" class="${r.action==='error'?'import-error-row':''}">
  <td>${r.line||'—'}</td><td>${esc(r.student_no)}</td><td>${esc(r.student_name)}</td>
  <td><span class="tag ${r.action==='error'||r.action==='archive'?'warning':r.action==='unchanged'?'neutral':''}">${label[r.action]||esc(r.action)}</span></td>
  <td class="reason-cell">${esc(r.detail)}</td></tr>`).join('');
 const issueCards=issues.map((e,i)=>{
  const v=importIssueLabel(e);
  const rowIndex=items.findIndex(x=>x.action==='error'&&x.line===e.line&&x.student_no===e.student_no&&x.student_name===e.student_name);
  const linked=rowIndex>=0?`<a class="import-issue-link" href="#import-row-${rowIndex}" data-target="import-row-${rowIndex}" aria-label="ดูรายการแถว ${Number(e.line)||'?'} ในตาราง">ดูในตาราง ${icon('down')}</a>`:'';
  const related=Array.isArray(e.related_students)&&e.related_students.length?`<div class="import-related">ผู้ที่เกี่ยวข้อง: ${e.related_students.map(x=>`<span>${esc(`แถว ${x.line} • ${x.student_no||'ไม่ระบุเลขประจำตัว'} • ${x.student_name||'ไม่ระบุชื่อ'}`)}</span>`).join('')}</div>`:'';
  return `<li class="import-issue" data-issue-index="${i}"><div class="import-issue-head"><strong>${esc(v.line)}</strong><span class="import-student-id">เลขประจำตัว: <strong>${esc(v.number)}</strong></span><span>ชื่อ: <strong>${esc(v.student)}</strong></span>${linked}</div>
   <div class="import-issue-detail">${icon('warning')} ${esc(v.detail)}</div>${related}</li>`;
 }).join('');
 container.innerHTML=`<div class="card stack"><div class="row between"><h3>② ตัวอย่างการเปลี่ยนแปลง • ม.${data.room.grade}/${data.room.room_no}</h3><span class="tag ${summary.errors?'warning':''}">${summary.errors?'มีข้อผิดพลาด':'พร้อมยืนยัน'}</span></div>
 <div class="import-stats"><span class="tag">เพิ่ม ${summary.add}</span><span class="tag neutral">แก้ไข ${summary.update}</span><span class="tag neutral">ไม่เปลี่ยน ${summary.unchanged}</span><span class="tag warning">นำออก ${summary.archive}</span><span class="tag ${summary.errors?'warning':'neutral'}">ผิดพลาด ${summary.errors}</span></div>
 ${issues.length?`<section class="import-errors" aria-labelledby="import-errors-heading" role="region">
  <div class="row between"><div><h4 id="import-errors-heading">${icon('warning')} พบข้อผิดพลาด ${issues.length} รายการ</h4><p class="sub">ระบุแถว เลขประจำตัว และชื่อผู้เรียน เพื่อค้นหาและแก้ไขใน Excel ก่อนตรวจใหม่</p></div>
  <button type="button" id="import-export-errors" class="btn small">${icon('download')} ดาวน์โหลดรายการผิดพลาด (.csv)</button></div>
  <ol class="import-issue-list">${issueCards}</ol></section>`:''}
 <div class="row between import-table-toolbar"><strong>ตารางพรีวิว (${items.length} แถว)</strong><div class="actions">
  ${hasRowErrors?`<button class="btn small" id="import-filter-errors" type="button" aria-pressed="true">เฉพาะแถวที่ผิด (${items.filter(r=>r.action==='error').length})</button><button class="btn small" id="import-filter-all" type="button" aria-pressed="false">แสดงทั้งหมด (${items.length})</button>`:''}
 </div></div><p id="import-filter-label" class="sub" aria-live="polite"></p>
 <div class="table-wrap"><table class="data-table"><thead><tr><th>แถว</th><th>เลขประจำตัว</th><th>ชื่อ-นามสกุล</th><th>การดำเนินการ</th><th>รายละเอียด</th></tr></thead><tbody>${rows}</tbody></table></div>
 ${data.mode==='sync'?`<div class="sync-confirm"><h3>${icon('warning')} โหมดซิงก์ทั้งห้อง</h3><p>นักเรียนที่ไม่อยู่ในไฟล์จำนวน <strong>${summary.archive}</strong> คน จะถูกนำออกจากรายการใช้งาน (ไม่ลบถาวร)</p>
 <label class="checkbox-inline"><input id="import-ack" type="checkbox"/> ยืนยันว่าได้ตรวจสอบรายชื่อที่จะนำออกทั้งหมดแล้ว</label>
 <label class="field"><span>พิมพ์รหัสห้อง <strong>${esc(data.room.id)}</strong> เพื่อยืนยัน</span><input id="import-confirm" autocomplete="off" placeholder="${esc(data.room.id)}"/></label></div>`:''}
 <div class="row between"><span class="sub">หากครูคนอื่นแก้ไขข้อมูลก่อนกดบันทึก ระบบจะให้พรีวิวใหม่ก่อน</span>
 <button class="btn primary" id="import-save" ${summary.errors?'disabled':''}>${icon('check')} ยืนยันและนำเข้าข้อมูล</button></div>
 <div id="import-save-response" role="status" class="mini"></div>
 </div>`;
 if(issues.length){container.querySelector('#import-export-errors').onclick=()=>downloadImportErrors(data);
  container.querySelectorAll('.import-issue-link').forEach(a=>a.addEventListener('click',event=>{
   event.preventDefault();const target=document.getElementById(a.dataset.target);
   if(target){target.hidden=false;target.scrollIntoView({behavior:'smooth',block:'center'});target.classList.add('import-highlight');
    setTimeout(()=>target.classList.remove('import-highlight'),1600);}
  }));
 }
 if(hasRowErrors){
  const tableRows=[...container.querySelectorAll('tr[data-import-action]')],filterLabel=container.querySelector('#import-filter-label');
  const setFilter=onlyErrors=>{for(const r of tableRows)r.hidden=onlyErrors&&r.dataset.importAction!=='error';
   container.querySelector('#import-filter-errors').setAttribute('aria-pressed',String(onlyErrors));
   container.querySelector('#import-filter-all').setAttribute('aria-pressed',String(!onlyErrors));
   filterLabel.textContent=onlyErrors?'กำลังแสดงเฉพาะนักเรียนที่มีข้อผิดพลาด':'กำลังแสดงนักเรียนทุกรายการ';};
  container.querySelector('#import-filter-errors').onclick=()=>setFilter(true);
  container.querySelector('#import-filter-all').onclick=()=>setFilter(false);
  setFilter(true);
 }
 const button=container.querySelector('#import-save');
 if(button)button.onclick=async()=>{
   const draft=state.importDraft;if(!draft)return;
   if(data.mode==='sync' && (!container.querySelector('#import-ack').checked || container.querySelector('#import-confirm').value.trim()!==data.room.id)){
      container.querySelector('#import-save-response').textContent='กรุณาติ๊กยืนยันและพิมพ์รหัสห้องให้ถูกต้อง';return;
   }
   button.disabled=true;
   container.querySelector('#import-save-response').textContent='กำลังตรวจสอบข้อมูลล่าสุดและบันทึก…';
   try{
     const output=await post('import/commit',{...draft.payload,preview_hash:draft.preview_hash,
       confirm_sync:data.mode==='sync'?data.room.id:undefined,
       acknowledge_archives:data.mode==='sync'?container.querySelector('#import-ack').checked:false});
     notify(`นำเข้าสำเร็จ เพิ่ม ${output.summary.add} / แก้ ${output.summary.update} / นำออก ${output.summary.archive}`);
     state.importDraft=null;state.importHistory=(await api('import/history')).items;renderImport();
     root.querySelector('#import-feedback').textContent='บันทึกสำเร็จแล้ว • เลขที่รายการ '+output.run_id;
   }catch(err){container.querySelector('#import-save-response').textContent='บันทึกไม่สำเร็จ: '+err.message;
     notify(err.message);button.disabled=false;}
 };
}


// v1.5 — club membership Excel: only existing students, teacher can target assigned clubs.
async function downloadClubCsv(clubId){
 const r=await fetch('/api/export/club-members?club_id='+encodeURIComponent(clubId),{credentials:'same-origin'});
 if(!r.ok)throw new Error((await r.json()).error||'ส่งออกชุมนุมไม่สำเร็จ');
 const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='SchoolHub_Club_Members.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function addManualEntry(holder,type){
 if(holder.children.length>=120){notify('พิมพ์ข้อมูลได้ครั้งละไม่เกิน 120 คน');return;}
 const fields=type==='student'?[['student_no','เลขประจำตัว'],['prefix','คำนำหน้า'],['first_name','ชื่อ'],['last_name','นามสกุล'],['club_name','ชื่อชุมนุม (ว่างได้)']]:[['student_no','เลขประจำตัว'],['student_name','ชื่อ-นามสกุล (ตรวจสอบ)']];
 const row=document.createElement('div');row.className='manual-row';
 row.innerHTML=fields.map(([key,label])=>`<label class="field"><span>${esc(label)}</span><input type="text" data-key="${key}" maxlength="140" ${key==='student_no'?'inputmode="numeric"':''} /></label>`).join('')+'<button type="button" class="btn small danger" aria-label="ลบแถว">ลบ</button>';
 row.querySelector('button').onclick=()=>row.remove();holder.append(row);
}
function getManualEntries(holder,type){
 const rows=[...holder.querySelectorAll('.manual-row')].map((row,i)=>{
  const item={source_line:i+1};row.querySelectorAll('input').forEach(input=>item[input.dataset.key]=input.value.trim());return item;
 }).filter(item=>Object.entries(item).some(([key,val])=>key!=='source_line'&&val));
 if(!rows.length)throw new Error('กรุณาพิมพ์ข้อมูลอย่างน้อย 1 คน');
 if(rows.length>120)throw new Error('นำเข้าได้ไม่เกิน 120 คนต่อครั้ง');
 return rows;
}
function renderClubImport(){
 const clubs=state.allowedClubs||[];
 if(!clubs.length){shell(`${title('นำเข้าสมาชิกชุมนุม','ยังไม่ได้รับมอบหมายชุมนุมที่นำเข้าได้')}<div class="card"><p>ผู้ดูแลต้องมอบหมายครูเป็นที่ปรึกษาชุมนุมและเปิดสิทธิ์นำเข้า Excel ก่อน</p></div>`);return;}
 const history=(state.clubImportHistory||[]).map(x=>`<tr><td>${esc(new Date(x.created_at).toLocaleString('th-TH'))}</td><td>${esc(x.club_name)}</td><td>${x.mode==='sync'?'ซิงก์':'เพิ่ม/ย้าย'}</td><td>${x.added}/${x.moved}/${x.removed}</td><td>${esc(x.actor)}</td></tr>`).join('');
 shell(`${title('นำเข้าสมาชิกชุมนุม','เพิ่ม/ย้ายสมาชิกโดยใช้เลขประจำตัวเดิมจากทะเบียน ไม่สร้างนักเรียนใหม่')}
 <section class="card stack import-panel">
 <div class="row between"><h3>① เลือกชุมนุมและไฟล์สมาชิก</h3><a class="btn" href="/templates/SchoolHub_Club_Members_v1.5.xlsx" download>${icon('download')} ดาวน์โหลดแบบฟอร์มชุมนุม (.xlsx)</a></div>
 <div class="warning-box mini">ใช้ไฟล์มาตรฐาน 2 คอลัมน์: เลขประจำตัวนักเรียน และ ชื่อ-นามสกุล (ตรวจสอบ) • อ่านไฟล์บนเครื่อง • ครั้งละไม่เกิน 120 คน • เมื่อย้ายชุมนุมจะบันทึกประวัติ</div>
 <div class="grid2"><label class="field"><span>ชุมนุมปลายทาง</span><select id="club-import-club">${clubs.map(c=>`<option value="${esc(c.id)}">${esc(c.name)} (${c.members} คน${c.capacity?'/'+c.capacity:''})</option>`).join('')}</select></label>
 <label class="field"><span>วิธีกรอกข้อมูล</span><select id="club-import-source"><option value="file">เลือกไฟล์ Excel/CSV</option><option value="manual">พิมพ์เลขประจำตัวและชื่อโดยตรง</option></select></label>
 <label class="field" id="club-import-file-wrap"><span>ไฟล์ .xlsx หรือ .csv</span><input type="file" id="club-import-file" accept=".xlsx,.csv"/></label>
 <label class="field"><span>โหมด</span><select id="club-import-mode"><option value="merge">เพิ่มสมาชิก/ย้ายตามไฟล์ (ไม่ถอนคนอื่น)</option>${canClubSync()?'<option value="sync">ซิงก์สมาชิกทั้งหมด (ถอนผู้ที่ไม่มีในไฟล์)</option>':''}</select></label>
 <label class="field"><span>เหตุผลประกอบ (จำเป็นเมื่อซิงก์หรืออนุญาตเกินโควตา)</span><input id="club-import-reason" maxlength="200" placeholder="เช่น ปรับทะเบียนชุมนุม ปีการศึกษา 2569"/></label></div>
 ${allAdmin()?'<label class="checkbox-inline"><input type="checkbox" id="club-import-override"> Admin: อนุญาตสมาชิกเกินโควตา</label><p class="reason-help">หากอนุญาตเกินโควตาต้องระบุเหตุผลอย่างน้อย 5 ตัวอักษร</p>':''}
 <div id="club-import-manual-wrap" class="manual-area" hidden><h4>พิมพ์สมาชิกชุมนุม (สูงสุด 120 คน)</h4><div id="club-import-manual-rows" class="manual-rows"></div><button type="button" class="btn" id="club-import-manual-add">+ เพิ่มแถว</button></div>
 <div class="actions"><button class="btn primary" id="club-import-preview">${icon('search')} ตรวจสอบข้อมูลก่อนนำเข้า</button><button class="btn" id="club-import-export">${icon('download')} ส่งออกรายชื่อชุมนุม (.csv)</button></div>
 <p class="sub" id="club-import-feedback" role="status"></p><div id="club-import-result" hidden></div></section>
 <section class="section card stack"><h3>ประวัติการนำเข้าชุมนุม (30 รายการล่าสุด)</h3>${table(['เวลา','ชุมนุม','โหมด','เพิ่ม/ย้าย/ถอน','ผู้ดำเนินการ'],history)}</section>`);
 const $=id=>root.querySelector('#'+id);
 $('club-import-source').onchange=()=>{const manual=$('club-import-source').value==='manual';$('club-import-file-wrap').hidden=manual;$('club-import-manual-wrap').hidden=!manual;state.clubImportDraft=null;$('club-import-result').hidden=true;};
 $('club-import-manual-add').onclick=()=>{addManualEntry($('club-import-manual-rows'),'club');state.clubImportDraft=null;$('club-import-result').hidden=true;};
 const clearClubPreview=()=>{state.clubImportDraft=null;$('club-import-result').hidden=true;};
 $('club-import-manual-rows').addEventListener('input',clearClubPreview);
 $('club-import-manual-rows').addEventListener('click',e=>{if(e.target.closest('button'))clearClubPreview();});
 addManualEntry($('club-import-manual-rows'),'club');
 $('club-import-export').onclick=async()=>{try{await downloadClubCsv($('club-import-club').value);}catch(e){notify(e.message);}};
 $('club-import-preview').onclick=async()=>{
  const b=$('club-import-preview');b.disabled=true;
  try{
   const file=$('club-import-file').files?.[0],rows=$('club-import-source').value==='manual'?getManualEntries($('club-import-manual-rows'),'club'):await readSchoolClubImport(file);
   const payload={club_id:$('club-import-club').value,mode:$('club-import-mode').value,
      reason:$('club-import-reason').value.trim(),override_capacity:!!$('club-import-override')?.checked,rows};
   const plan=await post('club-import/preview',payload);
   state.clubImportDraft={payload,preview_hash:plan.preview_hash};
   renderClubImportPreview(plan);
   $('club-import-feedback').textContent=`พรีวิว ${rows.length} แถว • ผิดพลาด ${plan.summary.errors} รายการ`;
  }catch(e){state.clubImportDraft=null;$('club-import-result').hidden=true;$('club-import-feedback').textContent=e.message;notify(e.message);}finally{b.disabled=false;}
 };
}
function renderClubImportPreview(plan){
 const el=root.querySelector('#club-import-result');el.hidden=false;
 const actionLabel={add:'เพิ่มสมาชิก',move:'ย้ายชุมนุม',remove:'ถอนสมาชิก',unchanged:'ไม่เปลี่ยน',error:'ผิดพลาด'};
 const issues=plan.errors||[],rows=plan.items||[];
 el.innerHTML=`<div class="card stack"><div class="row between"><h3>② ตรวจสอบข้อมูล • ${esc(plan.club.name)}</h3><span class="tag ${issues.length?'warning':''}">${issues.length?'พบข้อผิดพลาด':'พร้อมยืนยัน'}</span></div>
 <div class="import-stats"><span class="tag">เพิ่ม ${plan.summary.add}</span><span class="tag">ย้าย ${plan.summary.move}</span><span class="tag warning">ถอน ${plan.summary.remove}</span><span class="tag neutral">ไม่เปลี่ยน ${plan.summary.unchanged}</span><span class="tag warning">ผิดพลาด ${plan.summary.errors}</span></div>
 ${issues.length?`<div class="import-errors"><h4>${icon('warning')} รายการที่ต้องแก้ ${issues.length}</h4><ol class="import-issue-list">${issues.map(x=>`<li class="import-issue">แถว ${x.line||'ทั้งไฟล์'} • ${esc(x.student_no||'—')} • ${esc(x.student_name||'—')}<div class="import-issue-detail">${esc(x.detail)}</div></li>`).join('')}</ol></div>`:''}
 <div class="table-wrap"><table class="data-table"><thead><tr><th>แถว</th><th>เลขประจำตัว</th><th>ชื่อ-นามสกุล</th><th>การเปลี่ยนแปลง</th><th>รายละเอียด</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x.line||'—'}</td><td>${esc(x.student_no)}</td><td>${esc(x.student_name)}</td><td><span class="tag ${['remove','error'].includes(x.action)?'warning':''}">${actionLabel[x.action]}</span></td><td>${esc(x.detail)}</td></tr>`).join('')}</tbody></table></div>
 ${plan.mode==='sync'?`<div class="sync-confirm"><h3>${icon('warning')} ยืนยันการซิงก์ชุมนุม</h3><p>ระบบจะถอนนักเรียน ${plan.summary.remove} คนที่ไม่ได้อยู่ในไฟล์ออกจากชุมนุม (นักเรียนยังอยู่ในทะเบียน)</p>
 <label class="checkbox-inline"><input type="checkbox" id="club-import-ack"> ตรวจสอบรายชื่อทั้งหมดแล้ว</label>
 <label class="field"><span>พิมพ์ชื่อชุมนุม <b>${esc(plan.club.name)}</b> เพื่อยืนยัน</span><input id="club-import-confirm" autocomplete="off"></label></div>`:''}
 <button class="btn primary" id="club-import-save" ${issues.length?'disabled':''}>${icon('check')} ยืนยันการนำเข้าสมาชิกชุมนุม</button><p class="sub" id="club-import-result-text" role="status"></p></div>`;
 el.querySelector('#club-import-save').onclick=async()=>{
  const button=el.querySelector('#club-import-save'),draft=state.clubImportDraft;if(!draft)return;
  if(plan.mode==='sync' && (!el.querySelector('#club-import-ack').checked || el.querySelector('#club-import-confirm').value.trim()!==plan.club.name)){
    el.querySelector('#club-import-result-text').textContent='กรุณาติ๊กยืนยันและพิมพ์ชื่อชุมนุมให้ตรง';return;
  }
  button.disabled=true;
  try{
    const result=await post('club-import/commit',{...draft.payload,preview_hash:draft.preview_hash,
      confirm_club:plan.mode==='sync'?plan.club.name:undefined,
      acknowledge_removals:plan.mode==='sync'?true:false});
    state.clubImportDraft=null;notify(`สำเร็จ: เพิ่ม ${result.summary.add}, ย้าย ${result.summary.move}, ถอน ${result.summary.remove}`);
    await loadTab(true);
  }catch(e){button.disabled=false;el.querySelector('#club-import-result-text').textContent=e.message;notify(e.message);}
 };
}
const thailandDate=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const attendanceStates=['มา','สาย','ลา','ขาด'];
const attendanceLabel={room:'ห้องเรียน',club:'ชุมนุม',community:'บำเพ็ญประโยชน์',scout:'ลูกเสือ'};
const displayStudentName=s=>[s.prefix,s.first_name,s.last_name].filter(Boolean).join(' ').trim();
function attendancePills(person){
 return `<div class="attendance-tap" role="group" aria-label="เช็กชื่อ ${esc(displayStudentName(person))}">
 ${attendanceStates.map(status=>`<button type="button" class="att-tap ${person.status===status?'selected':''}" data-status="${status}" aria-pressed="${person.status===status}">${status}</button>`).join('')}
 <button type="button" class="att-tap unmarked ${!person.status?'selected':''}" data-status="" aria-label="ยังไม่ระบุ" aria-pressed="${!person.status}">—</button></div>`;
}
function attendanceSummary(counts){
 return Object.entries(counts).map(([name,total])=>`<span class="tag ${['ลา','ขาด'].includes(name)?'warning':'neutral'}">${esc(name)} ${Number(total)}</span>`).join('');
}
async function showCommunity(){return showUnifiedAttendance('community');}
async function showActivityAttendance(kind){return showUnifiedAttendance(kind);}
async function showUnifiedAttendance(kind){
 if(!['room','club','community','scout'].includes(kind))throw Error('ประเภทการเช็กชื่อไม่ถูกต้อง');
 const community=kind==='community'||kind==='scout';
 const config=kind==='community'?state.community:state.attendance[kind];
 const targets=kind==='club'?state.clubs.filter(c=>c.active):state.rooms.filter(r=>kind!=='scout'||r.grade<=3);
 const label=attendanceLabel[kind];
 if(!targets.length){shell(`${title('เช็กชื่อ'+label,'ไม่มีรายชื่อในขอบเขตที่ได้รับมอบหมาย')}<section class="card"><p>ยังไม่มี${kind==='club'?'ชุมนุม':'ห้องเรียน'}ที่ได้รับมอบหมาย กรุณาให้ผู้ดูแลตรวจสิทธิ์ของบัญชี</p></section>`);return;}
 const previous=community?config.room_id:config.id;
 const selected=targets.some(t=>t.id===previous)?previous:targets[0].id;
 if(community)config.room_id=selected;else config.id=selected;
 if(!config.date)config.date=thailandDate();
 const params=new URLSearchParams(community?{room_id:selected,date:config.date}:{kind,id:selected,date:config.date});
 const days=community?kind+'/dates?room_id='+encodeURIComponent(selected):'attendance/dates?kind='+kind+'&id='+encodeURIComponent(selected);
 const [data,history]=await Promise.all([api((community?kind+'/attendance?':'attendance/roster?')+params),api(days)]);
 if(data.term)config.term=Number(data.term);
 const targetYear=targets.find(t=>t.id===selected).year;
 const calendar=kind==='room'?{weeks:[]}:await api(`calendar?year=${targetYear}&term=${config.term}`);
 const auto=calendar.weeks.find(w=>w.date===config.date&&w.type!=='regular'&&w.date<=thailandDate());
 if(auto){data.counts={มา:data.items.length,สาย:0,ลา:0,ขาด:0,'ยังไม่ระบุ':0};for(const s of data.items){s.status='มา';s.marked_by='ปฏิทินกลาง (อัตโนมัติ)';}}
 const rows=data.items.map(s=>`<tr data-person="${esc(s.id)}"><td>${s.roll_no??'—'}</td><td>${esc(s.student_no)}</td>
 <td>${esc(displayStudentName(s))}${kind==='club'?`<div class="mini sub">ม.${esc(s.grade)}/${esc(s.room_no)}</div>`:''}</td>
 <td>${attendancePills(s)}</td><td class="mini" data-last-editor>${esc(s.marked_by||'—')}</td></tr>`).join('');
 const selectors=targets.map(t=>`<option value="${esc(t.id)}" ${t.id===selected?'selected':''}>${esc(kind==='club'?t.name:`ม.${t.grade}/${t.room_no}`)}</option>`).join('');
 shell(`${title('เช็กชื่อ'+label,'มา / สาย / ลา / ขาด / — (ยังไม่ระบุ) • บันทึกแยกแต่ละวันและประเภทกิจกรรม')}
 <section class="card stack">
 <div class="grid3">
 <label class="field"><span>${kind==='club'?'ชุมนุม':'ห้องเรียน'}</span><select id="attendance-target">${selectors}</select></label>
 <label class="field"><span>วันที่เช็กชื่อ</span><input id="attendance-date" type="date" value="${esc(config.date)}"></label>
 <label class="field"><span>ภาคเรียน${data.term?' (กำหนดไว้แล้วสำหรับวันนี้)':''}</span><select id="attendance-term" ${data.term?'disabled':''}><option value="1" ${config.term===1?'selected':''}>ภาคเรียน 1</option><option value="2" ${config.term===2?'selected':''}>ภาคเรียน 2</option></select></label>
 </div>
 <div class="attendance-toolbar actions">
 <button id="attendance-open" class="btn primary" type="button">เปิดรายชื่อวันที่เลือก</button>
 <button id="attendance-download" class="btn" type="button">${icon('download')} ดาวน์โหลดใบเช็กชื่อ (.xlsx)</button>
 <button id="attendance-download-blank" class="btn" type="button">${icon('download')} ฟอร์มเปล่า</button>
 <span class="tag neutral">นักเรียน ${data.items.length} คน</span></div>
 <p id="attendance-download-result" class="sub" role="status" aria-live="polite">ดาวน์โหลดแบบฟอร์มตามประเภทกิจกรรมที่เลือก</p>
 <div class="row" id="attendance-counts"><strong>สรุปสถานะ:</strong>${attendanceSummary(data.counts)}</div>
 ${auto?'<div class="banner">วันหยุด/สอบ/ปิดภาคเรียน: ระบบนับมาอัตโนมัติ ไม่ต้องเช็กชื่อ</div>':''}<p class="sub">แตะสถานะเพื่อบันทึกลง D1 ทันที • “—” คือยังไม่ระบุ ไม่ถือเป็นขาดเรียน • ดาวน์โหลด Excel รวมรายการเช็กชื่อในภาคเรียนที่เลือก</p>
 <div class="table-wrap"><table class="data-table attendance-table quick-attendance"><thead><tr><th>เลขที่</th><th>เลขประจำตัว</th><th>ชื่อ-นามสกุล</th><th>สถานะ</th><th>ผู้บันทึก</th></tr></thead><tbody>${rows}</tbody></table></div></section>
 <section class="card stack section"><h3>วันที่เคยเช็กชื่อ (100 วันล่าสุด)</h3><div class="attendance-day-chips">${history.items.length?history.items.map(h=>`<button class="btn small" data-att-date="${esc(h.date)}" type="button">${esc(h.date)} • ภาค ${h.term} • ${h.marked} คน</button>`).join(''):'ยังไม่มีวันที่บันทึก'}</div></section>`);
 const $=id=>root.querySelector('#'+id);
 $('attendance-open').onclick=async()=>{
   const currentId=$('attendance-target').value;
   if(community)config.room_id=currentId;else config.id=currentId;
   config.date=$('attendance-date').value;
   config.term=Number($('attendance-term').value);
   await loadTab(true);
 };
 root.querySelectorAll('[data-att-date]').forEach(button=>button.onclick=async()=>{
   config.date=button.dataset.attDate;await loadTab(true);
 });
 const peopleById=new Map(data.items.map(s=>[s.id,s]));
 const countsHost=$('attendance-counts'),termControl=$('attendance-term');
 root.querySelectorAll('[data-person]').forEach(row=>{
   const person=peopleById.get(row.dataset.person);if(!person)return;
   if(auto){row.querySelectorAll('.att-tap').forEach(button=>button.disabled=true);return;}
   row.querySelectorAll('.att-tap').forEach(button=>button.onclick=async()=>{
     if(row.dataset.busy==='1')return;
     row.dataset.busy='1';row.querySelectorAll('.att-tap').forEach(item=>item.disabled=true);
     const status=button.dataset.status||null;
     try{
       const payload={date:config.date,term:config.term,student_id:person.id,status,version:person.attendance_version};
       const result=community?await post(kind+'/mark',{...payload,room_id:selected}):await post('attendance/mark',{...payload,kind,id:selected});
       const old=person.status||'ยังไม่ระบุ',next=status||'ยังไม่ระบุ';
       data.counts[old]=Math.max(0,data.counts[old]-1);
       data.counts[next]=(data.counts[next]||0)+1;
       person.status=status;person.attendance_version=result.version;
       countsHost.innerHTML='<strong>สรุปสถานะ:</strong>'+attendanceSummary(data.counts);
       row.querySelector('[data-last-editor]').textContent=state.user.display_name;
       row.querySelectorAll('.att-tap').forEach(b=>{
         const yes=(b.dataset.status||null)===status;
         b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',String(yes));
       });
       if(!data.term){data.term=config.term;termControl.disabled=true;}
     }catch(e){notify(e.message);if(row.isConnected)await loadTab(true);return;}
     finally{row.dataset.busy='0';row.querySelectorAll('.att-tap').forEach(item=>item.disabled=false);}
   });
 });
 async function exportAttendance(blank=false){
   const buttons=[$('attendance-download'),$('attendance-download-blank')],status=$('attendance-download-result');
   buttons.forEach(b=>b.disabled=true);status.textContent='กำลังสร้างแบบฟอร์ม Excel…';
   try{
     const term=Number(config.term),formKind=kind==='room'?'room':kind;
     const formData=await api(`forms/data?kind=${formKind}&id=${encodeURIComponent(selected)}&term=${term}`);
     const activity=kind==='room'?`เช็กชื่อตามห้อง ${formData.label}`:kind==='community'?`บำเพ็ญประโยชน์ ${formData.label}`:formData.label;
     if(kind!=='room'){const report=await api(`books?kind=${kind}&id=${encodeURIComponent(selected)}&year=${formData.year}&term=${term}`);const {buildBookWorkbooks}=await import('./form-xlsx.js?v=1.10.0');if(blank)report.students=[];const files=await buildBookWorkbooks(report,report.details,activityLabels[kind],'assessment');await downloadAssessmentFiles(files);status.textContent='สร้างแบบประเมิน'+activityLabels[kind]+'แล้ว';return;}
     const result=await buildActivityForms({kind:formKind,term,year:Number(formData.year),activity,startDate:'',
       students:blank?[]:formData.students,sessions:blank?[]:formData.sessions,sessionCount:blank?0:formData.sessionCount||0});
     const link=document.createElement('a'),url=URL.createObjectURL(result.blob);
     link.href=url;link.download=blank?result.filename.replace(/\.(xlsx|zip)$/i,'_blank.$1'):result.filename;
     document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
     status.textContent=`ดาวน์โหลดสำเร็จ • ${blank?'ฟอร์มเปล่า':formData.students.length+' คน'} • ${result.pages} ไฟล์${result.note?' • '+result.note:''}`;
   }catch(e){status.textContent='ดาวน์โหลดไม่สำเร็จ: '+e.message;notify(e.message);}
   finally{buttons.forEach(b=>b.disabled=false);}
 }
 $('attendance-download').onclick=()=>exportAttendance(false);
 $('attendance-download-blank').onclick=()=>exportAttendance(true);
}
async function showPhotoDocument(kind){
 const options=await api('forms/options');
 shell(`${title('ภาพประกอบการจัดกิจกรรม '+(kind==='club'?'ชุมนุม':'บำเพ็ญประโยชน์'),'อัปโหลดภาพ ครอปให้พอดีกับกรอบ และดาวน์โหลด Word แยกตามประเภท')}
 <div id="photo-report-host"></div>`);
 mountPhotoReport(root.querySelector('#photo-report-host'),{kind,options});
}

function renderForms(){
 const options=state.formOptions||{rooms:[],clubs:[]};
 shell(`${title('แบบฟอร์มกิจกรรมอื่น','ใช้รูปแบบจากตารางเช็คเวลาเรียน 2.69.xlsx • สร้างไฟล์ Excel ในเบราว์เซอร์')}
 <section class="card stack"><div class="banner mini">สำหรับกิจกรรมอื่นที่ใช้รายชื่อห้องเรียน • ชุมนุม บำเพ็ญประโยชน์ และลูกเสือ ให้ใช้เมนูของกิจกรรมนั้นโดยตรง</div><div class="warning-box mini">ฟอร์มเปล่าจะไม่ใส่รายชื่อหรือผลเช็กชื่อ • ฟอร์มเติมข้อมูลใช้ทะเบียนตามสิทธิ์บัญชี • กิจกรรมอื่นเติมเฉพาะทะเบียนนักเรียน</div>
 <div class="grid2">

 <label class="field"><span>ห้องเรียน</span><select id="form-target"></select></label>
 <label class="field"><span>ปีการศึกษา</span><input id="form-year" type="number" min="2500" max="2700" value="2569"></label>
 <label class="field"><span>ภาคเรียน</span><select id="form-term"><option value="1">1</option><option value="2" selected>2</option></select></label>
 <label class="field"><span>รูปแบบการดาวน์โหลด</span><select id="form-mode"><option value="filled">เติมรายชื่อนักเรียน</option><option value="blank">ฟอร์มเปล่า (ไม่ใส่รายชื่อ/ผลเช็กชื่อ)</option></select></label>
 <label class="field"><span>วันที่เริ่มกิจกรรม (ไม่บังคับ; ใช้ทำหัวตาราง 20 สัปดาห์)</span><input id="form-start" type="date"></label>
 <label class="field" id="form-other-wrap"><span>ชื่อกิจกรรมอื่น ๆ</span><input id="form-other-name" maxlength="80" placeholder="ระบุชื่อกิจกรรมอื่น"></label>
 </div><p class="sub">หนึ่งหน้ารองรับรายชื่อ 41 คน ถ้ามีมากกว่านั้น ระบบจะจัดเป็นหลายไฟล์ Excel ภายใน ZIP โดยไม่ตัดรายชื่อทิ้ง</p>
 <div class="actions"><button id="form-download" class="btn primary">${icon('download')} ดาวน์โหลดแบบฟอร์ม Excel</button><a class="btn" href="/templates/SchoolHub_Attendance_2_69_Original.xlsx" download>ดูไฟล์ต้นฉบับ</a></div>
 <p id="form-result" class="sub" role="status" aria-live="polite"></p>
 </section>`);
 const $=id=>root.querySelector('#'+id);
 $('form-target').innerHTML=options.rooms.map(item=>`<option value="${esc(item.id)}">ม.${item.grade}/${item.room_no}</option>`).join('');
 $('form-download').onclick=async()=>{
  const button=$('form-download'),status=$('form-result'),kind='other',target=$('form-target').value,mode=$('form-mode').value;
  if(mode==='filled'&&!target){status.textContent='ไม่มีห้องเรียนที่ได้รับอนุญาต';return;}
  button.disabled=true;status.textContent='กำลังสร้างแบบฟอร์มตามต้นฉบับ…';
  try{
   const term=Number($('form-term').value),year=Number($('form-year').value);
   const data=mode==='filled'?await api(`forms/data?kind=${kind}&id=${encodeURIComponent(target)}&term=${term}`):{kind,year,term,label:'',students:[],sessions:[]};
   const activity=$('form-other-name').value.trim();
   if(kind==='other'&&!activity)throw new Error('กรุณาระบุชื่อกิจกรรมอื่น ๆ');
   const result=await buildActivityForms({kind,term,year:mode==='filled'?Number(data.year):year,activity:activity||data.label,
     startDate:$('form-start').value,students:data.students,sessions:data.sessions,sessionCount:data.sessionCount||0});
   const url=URL.createObjectURL(result.blob),a=document.createElement('a');a.href=url;a.download=result.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
   status.textContent=`สร้างไฟล์สำเร็จ • ${data.students.length} คน • ${result.pages} หน้า${result.note?' • '+result.note:''}`;
  }catch(e){status.textContent='ดาวน์โหลดไม่สำเร็จ: '+e.message;notify(e.message);}finally{button.disabled=false;}
 };
}

const yearChoices=()=>[...new Set(state.rooms.map(r=>r.year))].sort((a,b)=>b-a);
const termOptions=t=>`<option value="1" ${t===1?'selected':''}>ภาคเรียน 1</option><option value="2" ${t===2?'selected':''}>ภาคเรียน 2</option>`;
const yearOptions=y=>yearChoices().map(x=>`<option value="${x}" ${x===y?'selected':''}>${x}</option>`).join('');
const weekTypes={regular:'จัดกิจกรรม',holiday:'วันหยุด (นับมา)',exam:'สอบ (นับมา)',closed:'ปิดภาคเรียน (นับมา)'};
let calendarSelection={year:2569,term:2};
async function showCalendar(){if(!allAdmin()){state.tab='dashboard';return loadTab();}const {year,term}=calendarSelection,cal=await api(`calendar?year=${year}&term=${term}`);const weeks=cal.weeks.length?cal.weeks:Array.from({length:20},(_,i)=>({week:i+1,date:'',type:'regular',note:''}));
 shell(`${title('ปฏิทินกลาง 20 สัปดาห์','Admin กำหนดวันที่กลางสำหรับชุมนุม บำเพ็ญประโยชน์ และลูกเสือ')}
 <section class="card stack"><div class="grid2"><label class="field"><span>ปีการศึกษา</span><select id="cal-year">${yearOptions(year)}</select></label><label class="field"><span>ภาคเรียน</span><select id="cal-term">${termOptions(term)}</select></label></div><div class="banner">วันหยุด วันสอบ และปิดภาคเรียนจะนับมาเมื่อถึงวันที่กำหนด ไม่แก้ประวัติเช็กชื่อเดิม</div><div class="row"><label class="field"><span>วันเริ่มสัปดาห์ที่ 1</span><input id="cal-start" type="date" value="${esc(weeks[0].date)}"></label><button id="cal-fill" class="btn">เติมวันที่ทุก 7 วัน</button></div><form id="cal-form" class="stack"><div class="table-wrap"><table class="data-table"><thead><tr><th>สัปดาห์</th><th>วันที่</th><th>ประเภท</th><th>หมายเหตุ</th></tr></thead><tbody>${weeks.map((w,i)=>`<tr data-week="${i}"><td>${i+1}</td><td><input type="date" name="date" value="${esc(w.date)}" required></td><td><select name="type">${Object.entries(weekTypes).map(([v,label])=>`<option value="${v}" ${w.type===v?'selected':''}>${label}</option>`).join('')}</select></td><td><input name="note" maxlength="120" value="${esc(w.note)}"></td></tr>`).join('')}</tbody></table></div><button class="btn primary" type="submit">บันทึกปฏิทินกลาง</button></form></section>`);
 const q=id=>root.querySelector('#'+id);q('cal-year').onchange=q('cal-term').onchange=()=>{calendarSelection={year:Number(q('cal-year').value),term:Number(q('cal-term').value)};loadTab();};q('cal-fill').onclick=()=>{const d=q('cal-start').value;if(!d)return notify('กรุณาเลือกวันเริ่ม');root.querySelectorAll('[data-week]').forEach((row,i)=>{const date=new Date(d+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+7*i);row.querySelector('[name=date]').value=date.toISOString().slice(0,10);});};q('cal-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{const rows=[...root.querySelectorAll('[data-week]')].map(row=>Object.fromEntries([...row.querySelectorAll('input,select')].map(x=>[x.name,x.value])));await post('calendar',{year,term,version:cal.version,weeks:rows});notify('บันทึกปฏิทินแล้ว');await loadTab();}catch(err){notify(err.message);button.disabled=false;}};}
async function mountAssessmentOverview(host){if(!host)return;
 host.innerHTML=`<h3>ผลประเมินแยกตามห้องเรียน (80% และเกณฑ์อื่น)</h3><div class="grid3"><label class="field"><span>กิจกรรม</span><select id="ov-kind">${Object.entries(activityLabels).map(([k,v])=>`<option value="${k}" ${k===overviewSelection.activity?'selected':''}>${v}</option>`).join('')}</select></label><label class="field"><span>ปีการศึกษา</span><select id="ov-year">${yearOptions(yearChoices().includes(overviewSelection.year)?overviewSelection.year:yearChoices()[0]||2569)}</select></label><label class="field"><span>ภาคเรียน</span><select id="ov-term">${termOptions(overviewSelection.term)}</select></label></div><div id="ov-results" aria-live="polite"></div>`;
 let token=0;const params=()=>new URLSearchParams({kind:host.querySelector('#ov-kind').value,year:host.querySelector('#ov-year').value,term:host.querySelector('#ov-term').value});
 const refresh=async()=>{closeAssessmentDetails();const n=++token,out=host.querySelector('#ov-results'),p=params();out.textContent='กำลังโหลดผลประเมิน…';try{const d=await api('assessment/overview?'+p);if(n!==token||!host.isConnected)return;out.innerHTML='<div id="ov-room-list">'+(d.configured?'':'<p class="warning-box">ยังไม่ได้ตั้งปฏิทิน 20 สัปดาห์ จึงยังไม่สรุปผล</p>')+table(['ห้อง','ทั้งหมด','ผ่าน','ไม่ผ่าน','รอประเมิน','รายละเอียด'],d.items.map(r=>`<tr><td>ม.${r.grade}/${r.room_no}</td><td>${r.total}</td><td><span class="tag">${r.passed}</span></td><td><span class="tag warning">${r.failed}</span></td><td>${r.pending}</td><td><button type="button" class="btn small" data-ov-room="${esc(r.id)}">ดูรายละเอียด</button></td></tr>`).join(''))+'</div>';
 const open=(b,mode='push')=>{const room=d.items.find(r=>String(r.id)===b.dataset.ovRoom);if(!room||n!==token||!host.isConnected)return;overviewSelection.room=String(room.id);syncRoute(mode);try{openAssessmentDetails({room,params:p,activityLabel:activityLabels[p.get('kind')],load:api,clubName,trigger:b,mount:out,roomList:out.querySelector('#ov-room-list'),onUserClose:()=>{overviewSelection.room='';syncRoute();}});}catch(e){closeAssessmentDetails();overviewSelection.room='';syncRoute('replace');notify('เปิดรายละเอียดไม่สำเร็จ: '+e.message);const message=document.createElement('p');message.className='warning-box';message.textContent='เปิดรายละเอียดไม่สำเร็จ: '+e.message;out.prepend(message);}};
 const buttons=[...out.querySelectorAll('[data-ov-room]')];buttons.forEach(b=>b.onclick=()=>open(b));
 if(overviewSelection.room){const b=buttons.find(b=>b.dataset.ovRoom===overviewSelection.room);if(b)open(b,'replace');else{overviewSelection.room='';syncRoute('replace');}}
 }catch(e){if(n===token&&host.isConnected)out.textContent='โหลดผลประเมินไม่สำเร็จ: '+e.message;}};
 const readSelection=()=>{const p=params();Object.assign(overviewSelection,{activity:p.get('kind'),year:Number(p.get('year'))||yearChoices()[0]||2569,term:Number(p.get('term'))||2});};
 readSelection();syncRoute('replace');host.querySelectorAll('select').forEach(s=>s.onchange=()=>{readSelection();overviewSelection.room='';syncRoute();void refresh();});await refresh();}
async function downloadAssessmentFiles(files){if(files.length===1){downloadFile(files[0].blob,files[0].name);return;}const {packageZip,crc32}=await import('./form-xlsx.js?v=1.10.0');const entries=await Promise.all(files.map(async f=>{const packed=new Uint8Array(await f.blob.arrayBuffer());return {name:f.name,packed,method:0,crc:crc32(packed),plainSize:packed.length};}));downloadFile(packageZip(entries),'03_assessments.zip');}
const bookSelection={};const bookImages=new Map();
async function showBook(kind,page){if(!activityLabels[kind])return;const label=activityLabels[kind],targets=kind==='club'?state.clubs.filter(c=>c.active):state.rooms.filter(r=>kind!=='scout'||r.grade<=3);if(!targets.length){shell(title(label,'ไม่มีข้อมูลในขอบเขตที่รับผิดชอบ'));return;}
 const selection=bookSelection[kind]||{id:targets[0].id,term:2};if(!targets.some(t=>t.id===selection.id))selection.id=targets[0].id;bookSelection[kind]=selection;const target=targets.find(t=>t.id===selection.id),year=target.year,term=selection.term,id=target.id,data=await api(`books?kind=${kind}&id=${encodeURIComponent(id)}&year=${year}&term=${term}`),d=data.details,military=isMilitaryClub(kind,data.label);
 const key=`${state.user.id}:${kind}:${id}:${year}:${term}`,draft=bookImages.get(key)||{images:[]};bookImages.set(key,draft);
 const pages={cover:'1. หน้าปกกิจกรรม',schedule:'2. ตารางจัดกิจกรรม',assessment:'3. แบบประเมิน',photos:'4. ภาพประกอบ',export:'ส่งออกเอกสารทั้งเล่ม'};
 const field=(name,caption,val,max=90)=>`<label class="field"><span>${caption}</span><input name="${name}" value="${esc(val)}" maxlength="${max}"></label>`;
 const textarea=(name,caption,val,max)=>`<label class="field"><span>${caption}</span><textarea name="${name}" rows="4" maxlength="${max}">${esc(val)}</textarea></label>`;
 const counts={pass:data.students.filter(s=>s.result==='ผ').length,fail:data.students.filter(s=>s.result==='มผ').length,pending:data.students.filter(s=>s.result==='รอประเมิน').length};
 shell(`${title(label+' — '+pages[page],'จัดทำเล่มตามแบบฟอร์มโรงเรียน • ปีการศึกษา '+year)}<section class="card stack"><div class="grid2"><label class="field"><span>${kind==='club'?'ชุมนุม':'ห้องเรียน'}</span><select id="book-target">${targets.map(t=>`<option value="${esc(t.id)}" ${t.id===id?'selected':''}>${esc(kind==='club'?t.name:`ม.${t.grade}/${t.room_no}`)} (${t.year})</option>`).join('')}</select></label><label class="field"><span>ภาคเรียน</span><select id="book-term">${termOptions(term)}</select></label></div><div class="actions book-page-tabs">${Object.entries(pages).map(([p,l])=>`<button class="btn ${p===page?'primary':''}" data-book-page="${p}">${l}</button>`).join('')}</div>${data.calendar.weeks.length!==20?'<div class="warning-box">ยังไม่ได้ตั้งปฏิทินกลาง 20 สัปดาห์ • ดาวน์โหลดร่างได้โดยเว้นวันที่ที่ยังไม่มีข้อมูล</div>':''}<div class="row"><span class="tag neutral">ทั้งหมด ${data.students.length}</span><span class="tag">ผ่าน ${counts.pass}</span><span class="tag warning">ไม่ผ่าน ${counts.fail}</span><span class="tag neutral">รอประเมิน ${counts.pending}</span></div></section>
 <form id="book-form" class="card section stack">
 ${page==='cover'?`${field('activity','ชื่อกิจกรรม',d.activity||data.label)}<div class="grid2">${field('advisor1','ครูที่ปรึกษาคนที่ 1',d.advisor1,80)}${field('advisor2','ครูที่ปรึกษาคนที่ 2',d.advisor2,80)}</div>${textarea('objectives','ผลการเรียนรู้ของกิจกรรม (แก้ไขได้ตามกิจกรรม)',d.objectives,300)}<fieldset class="cover-signers stack"><legend>รายชื่อผู้ลงนามหน้าปก</legend><p class="sub">ระบุชื่อพร้อมคำนำหน้า • เว้นชื่อได้หากยังไม่ทราบ • ลายเซ็นจริงยังเว้นว่างไว้ให้ลงนาม • ชื่อรองฯ และผู้อำนวยการเริ่มจากแม่แบบเดิม กรุณาตรวจสอบก่อนส่งออก</p><div class="grid2">${field('advisorSign','ครูที่ปรึกษาผู้ลงนาม (ว่าง = ใช้ครูที่ปรึกษาคนที่ 1)',d.advisorSign,80)}${field('activityHead','หัวหน้ากิจกรรมพัฒนาผู้เรียน',d.activityHead,80)}${field('assessmentHead','หัวหน้างานวัดผล',d.assessmentHead,80)}${field('deputyDirector','รองผู้อำนวยการโรงเรียน',d.deputyDirector,80)}${field('director','ผู้อำนวยการโรงเรียน',d.director,80)}</div></fieldset><button type="button" class="btn" id="book-part">ดาวน์โหลดหน้าปก (.docx)</button>`:''}
 ${page==='schedule'?`${field('place','สถานที่จัดกิจกรรม',d.place||schoolName)}<div class="table-wrap"><table class="data-table"><thead><tr><th>สัปดาห์</th><th>วันที่</th><th>รายการปฏิบัติ</th><th>หมายเหตุ</th></tr></thead><tbody>${d.schedule.map((w,i)=>`<tr><td>${i+1}</td><td>${esc(data.calendar.weeks[i]?.date||'—')}<div class="mini">${esc(weekTypes[data.calendar.weeks[i]?.type]||'')}</div></td><td><input name="task${i}" maxlength="180" value="${esc(w.task)}"></td><td><input name="note${i}" maxlength="100" value="${esc(w.note)}"></td></tr>`).join('')}</tbody></table></div><button type="button" class="btn" id="book-part">ดาวน์โหลดตาราง (.xlsx)</button>`:''}
 ${page==='assessment'?`${military?'<div class="banner">ชุมนุมนักศึกษาวิชาทหาร: แบบประเมิน 3 ใบ (ปี 1, ปี 2, ปี 3) • ค่าเริ่มต้น ม.4/5/6 = ปี 1/2/3 กรุณาตรวจและแก้ชั้นปีจริงรายบุคคลก่อนบันทึก/ส่งออก</div>':'<div class="banner">แบบประเมินรวม 1 ใบ • ไม่แยกปี/รุ่นหรือระดับชั้น</div>'}<p class="sub">มา/สาย = 1 • ลา/ขาด = 0 • วันหยุด/สอบ/ปิดภาคเรียน = มา • ผ่าน 16/20 เมื่อครบข้อมูล 20 สัปดาห์ • สามารถระบุไม่ผ่านเกณฑ์อื่นพร้อมเหตุผลได้ โดยไม่แก้เวลาเรียน</p>${table(['เลขที่','เลขประจำตัว','ชื่อ-นามสกุล','ชั้น',...(military?['ชั้นปี นศท.']:[]),'มา/สาย','บันทึกแล้ว','ผล','ไม่ผ่านเกณฑ์อื่น','หมายเหตุ'],data.students.map(s=>`<tr><td>${s.roll_no??'—'}</td><td>${esc(s.student_no)}</td><td>${esc(displayStudentName(s))}</td><td>ม.${s.grade}/${s.room_no}</td>${military?`<td><select name="militaryYear:${esc(s.id)}" aria-label="ชั้นปี นศท. ${esc(displayStudentName(s))}">${militaryYear(s,{})?'':'<option value="">ยังไม่ระบุ</option>'}${[1,2,3].map(y=>`<option value="${y}" ${militaryYear(s,d)===y?'selected':''}>ปี ${y}</option>`).join('')}</select></td>`:''}<td>${s.attended}/20</td><td>${s.recorded}/20</td><td>${esc(s.result)}<p class="sub">${esc(s.assessment_reason||'')}</p></td><td><label class="checkbox-inline"><input type="checkbox" name="otherFail:${esc(s.id)}" ${s.assessment_other_fail?'checked':''}> ไม่ผ่าน</label></td><td><textarea name="assessmentNote:${esc(s.id)}" maxlength="100" rows="2" aria-label="หมายเหตุ ${esc(displayStudentName(s))}" placeholder="เช่น ไม่ส่งงาน">${esc(s.assessment_note||'')}</textarea></td></tr>`).join(''))}<button type="button" class="btn" id="book-part">ดาวน์โหลดแบบประเมิน ${military?'3 ใบ (.zip)':'(.xlsx)'}</button>`:''}
 ${page==='photos'?`<div id="book-collage"></div>${field('photoActivity','ชื่อกิจกรรมในหน้าภาพ',d.photoActivity||d.activity||data.label)}${field('photoDate','วันที่ทำกิจกรรม (วันเดียวหรือช่วงวันที่)',d.photoDate,35)}${field('place','สถานที่',d.place||schoolName)}${textarea('photoDetails','ลักษณะการทำกิจกรรมพอสังเขป',d.photoDetails,240)}<button type="button" id="book-part" class="btn">ดาวน์โหลดภาพประกอบ (.docx)</button><p class="sub">ภาพไม่ถูกส่งขึ้น D1 • เก็บชั่วคราวในแท็บนี้จนออกจากระบบหรือรีเฟรช</p>`:''}
 ${page==='export'?`<h3>ส่งออกเอกสารตามลำดับเล่ม</h3><p>1. หน้าปก Word → 2. ตารางกิจกรรม Excel → 3. แบบประเมิน Excel → 4. ภาพประกอบ Word</p><p class="sub">ผลประเมินและปฏิทินดึงจาก D1 ล่าสุด • ภาพที่เลือกไว้จะแสดงด้านล่าง</p><div id="book-collage"></div><div class="actions"><button type="button" id="book-export" class="btn primary">${icon('download')} ดาวน์โหลดทั้งเล่ม ZIP (Word + Excel)</button><button type="button" id="book-export-pdf" class="btn primary">${icon('download')} ดาวน์โหลดทั้งเล่ม PDF</button></div>${kind==='scout'?'<p class="warning-box">ยังไม่มีต้นฉบับลูกเสือเฉพาะประเภท • เอกสารใช้แม่แบบบำเพ็ญประโยชน์ที่ปรับชื่อเป็นลูกเสือ โปรดตรวจและอนุมัติก่อนใช้</p>':''}<p class="warning-box">ดาวน์โหลดได้แม้ข้อมูลยังไม่ครบ โดยระบบจะแจ้งเตือนก่อน • PDF สร้างในเบราว์เซอร์โดยอิงตำแหน่งตามแบบฟอร์มโรงเรียนมากขึ้น พร้อมโลโก้ครบ 2 จุดในหน้าปก • หากต้องการแบบต้นฉบับตรงทุกจุดที่สุด ให้ใช้ ZIP</p>`:''}
 ${page!=='export'?'<button type="submit" class="btn primary">บันทึกรายละเอียดลงระบบ</button>':''}<p role="status" id="book-msg" class="sub"></p></form>`);
 const q=id=>root.querySelector('#'+id),form=q('book-form');let image=()=>Promise.reject(Error('กรุณาแนบภาพ'));if(q('book-collage'))image=mountCollage(q('book-collage'),draft);
 function edited(){const vals=getForm(form),details={...d};for(const k of ['activity','advisor1','advisor2','advisorSign','activityHead','assessmentHead','deputyDirector','director','objectives','place','grouping','photoActivity','photoDate','photoDetails'])if(k in vals)details[k]=vals[k];if(page==='assessment'&&military){const overrides={...(d.militaryYears||{})};for(const student of data.students){const y=Number(vals['militaryYear:'+student.id]);if([1,2,3].includes(y)){if(y!==militaryYear(student,d))overrides[student.id]=y;}else delete overrides[student.id];}details.militaryYears=overrides;}if(page==='assessment'){const notes={...(d.assessmentNotes||{})};for(const student of data.students){const note=String(vals['assessmentNote:'+student.id]||'').trim(),otherFail=vals['otherFail:'+student.id]==='on';if(note||otherFail)notes[student.id]={note,otherFail};else delete notes[student.id];}details.assessmentNotes=notes;}if(page==='schedule')details.schedule=d.schedule.map((w,i)=>({task:vals['task'+i]||'',note:vals['note'+i]||''}));return details;}
 let savedForm=JSON.stringify(edited());routeLeaveGuard=()=>page!=='export'&&JSON.stringify(edited())!==savedForm;
 async function save(){const details=edited();if(page==='assessment'&&Object.values(details.assessmentNotes||{}).some(n=>n.otherFail&&!n.note))throw Error('กรุณาระบุเหตุผลของนักเรียนที่เลือกไม่ผ่านเกณฑ์อื่น');const r=await post('books',{kind,id,year,term,version:data.version,details});data.version=r.version;Object.assign(d,details);savedForm=JSON.stringify(edited());return details;}
 q('book-target').onchange=q('book-term').onchange=()=>{if(routeLeaveGuard?.()&&!confirm('ยังไม่ได้บันทึกรายละเอียด ต้องการเปลี่ยนหน้าหรือไม่?')){q('book-target').value=id;q('book-term').value=String(term);return;}selection.id=q('book-target').value;selection.term=Number(q('book-term').value);loadTab();};root.querySelectorAll('[data-book-page]').forEach(b=>b.onclick=()=>{if(routeLeaveGuard?.()&&!confirm('ยังไม่ได้บันทึกรายละเอียด ต้องการเปลี่ยนหน้าหรือไม่?'))return;state.tab=`book-${kind}-${b.dataset.bookPage}`;loadTab();});
 form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;try{await save();if(page==='assessment'){notify('บันทึกผลและหมายเหตุเรียบร้อย');await loadTab();}else q('book-msg').textContent='บันทึกเรียบร้อย';}catch(err){q('book-msg').textContent=err.message;}finally{b.disabled=false;}};
 if(q('book-part'))q('book-part').onclick=async()=>{const b=q('book-part');b.disabled=true;try{const details=edited();if(page==='cover')downloadFile(await coverDoc(data,details),'01_cover.docx');if(page==='photos'){if(draft.pending)throw Error('กำลังอ่านภาพ กรุณาลองใหม่');if(!draft.images.length&&!confirm('ยังไม่ได้แนบภาพ ต้องการดาวน์โหลดหน้าภาพประกอบเปล่าหรือไม่?'))return;downloadFile(await photoDoc(data,details,draft.images.length?await image():null),'04_photos.docx');}if(page==='schedule'||page==='assessment'){if(page==='assessment'&&JSON.stringify(details)!==JSON.stringify(d))throw Error('กรุณาบันทึกผลและหมายเหตุก่อนดาวน์โหลด');const {buildBookWorkbooks}=await import('./form-xlsx.js?v=1.10.0');const files=await buildBookWorkbooks(data,details,label,page);await downloadAssessmentFiles(files);}q('book-msg').textContent='สร้างเอกสารแล้ว';}catch(e){q('book-msg').textContent=e.message;}finally{b.disabled=false;}};
 if(q('book-export')){const buttons=[q('book-export'),q('book-export-pdf')],msg=q('book-msg');let busy=false;const run=async(pdf)=>{if(busy)return;busy=true;buttons.forEach(b=>b.disabled=true);try{if(draft.pending)throw Error('กำลังอ่านภาพ กรุณาลองดาวน์โหลดอีกครั้งหลังอ่านภาพเสร็จ');msg.textContent='กำลังตรวจสอบข้อมูลล่าสุด…';const fresh=await api(`books?kind=${kind}&id=${encodeURIComponent(id)}&year=${year}&term=${term}`);const warnings=bookWarnings(fresh,fresh.details,draft.images.length);if(warnings.length&&!confirm('ข้อมูลยังไม่ครบ:\n• '+warnings.join('\n• ')+'\n\nต้องการดาวน์โหลดทั้งเล่มต่อหรือไม่?')){msg.textContent='ยกเลิกการดาวน์โหลด';return;}msg.textContent='กำลังสร้างเอกสารทั้งเล่ม…';const photo=draft.images.length?await image():null;const blob=pdf?await (await import('./book-pdf.js?v=1.10.0')).exportBookPdf(fresh,fresh.details,photo):await exportBook(fresh,fresh.details,photo);downloadFile(blob,`SchoolHub_${kind}_${year}_T${term}_book.${pdf?'pdf':'zip'}`);msg.textContent='สร้างเอกสารทั้งเล่มแล้ว';}catch(e){msg.textContent='ดาวน์โหลดไม่สำเร็จ: '+e.message;}finally{busy=false;buttons.forEach(b=>b.disabled=false);}};buttons[0].onclick=()=>run(false);buttons[1].onclick=()=>run(true);}
}
async function loadTab(reload=false,fromRoute=false){if(!state.user)return;
 if(routeLoading){pendingRoute={hash:currentRoute()};return;}
 routeLoading=true;routeLeaveGuard=null;state.tab=permittedTab(state.tab);syncRoute(fromRoute?'replace':'push');
 try{await loadTabCore(reload);}finally{routeLoading=false;if(pendingRoute&&state.user){const {hash}=pendingRoute;pendingRoute=null;applyRoute(hash);await loadTab(false,true);}}
}
async function loadTabCore(reload=false){if(!state.user)return;
 loading();try{
   // Read lookup tables on every navigation to reflect latest changes across users.
   const [rooms,clubs]=await Promise.all([api('rooms'),api('clubs')]);state.rooms=rooms.items;state.clubs=clubs.items;
   if(state.tab.startsWith('book-')){const [,kind,page]=state.tab.split('-');await showBook(kind,page);return;}
   switch(state.tab){
    case 'calendar':await showCalendar();break;
    case 'attendance-scout':await showActivityAttendance('scout');break;
    case 'dashboard':{const [summary,breakdown]=await Promise.all([api('dashboard'),api('dashboard/rooms')]);state.dashboard=summary;state.roomBreakdown=breakdown.items;renderDashboard();break;}
    case 'archived':{if(!allAdmin()){state.tab='dashboard';return loadTabCore();}const params=new URLSearchParams({page:String(state.page),q:state.query});state.archived=(await api('students/archived?'+params)).items;renderArchived();break;}
    case 'club-import':{if(!canClubImport()){state.tab='dashboard';return loadTabCore();}const [allowed,hist]=await Promise.all([api('club-import/allowed'),api('club-import/history')]);state.allowedClubs=allowed.items;state.clubImportHistory=hist.items;renderClubImport();break;}
    case 'community':state.tab='community-attendance';await showCommunity();break;
    case 'community-attendance':await showCommunity();break;
    case 'attendance-room':await showActivityAttendance('room');break;
    case 'attendance-club':await showActivityAttendance('club');break;
    case 'photo-club':await showPhotoDocument('club');break;
    case 'photo-community':await showPhotoDocument('community');break;
    case 'forms':state.formOptions=await api('forms/options');renderForms();break;
    case 'import':{if(!canUseImport()){state.tab='dashboard';return loadTabCore();}state.importHistory=(await api('import/history')).items;renderImport();break;}
    case 'club-transfer':{const f=transferFilters,params=new URLSearchParams({page:String(state.page),q:f.q,room_id:f.room,club_id:f.unassigned?'':f.club,unassigned:f.unassigned?'1':'0'});const result=await api('students?'+params);state.students=result.items;state.studentTotal=Number(result.total||0);if(!state.students.length&&state.page>1){state.page=Math.max(1,Math.ceil(state.studentTotal/50));return loadTabCore();}renderClubTransfer();break;}
    case 'students':{const params=new URLSearchParams({page:String(state.page),q:state.query,room_id:state.roomFilter,club_id:state.clubFilter});const result=await api('students?'+params);state.students=result.items;state.studentTotal=Number(result.total||0);renderStudents();break;}
    case 'clubs':renderClubs();break;
    case 'rooms':renderRooms();break;
    case 'export':renderExport();break;
    case 'users':if(!allAdmin()){state.tab='dashboard';return loadTabCore();}Object.assign(state,await api('users'));renderUsers();break;
    case 'audit':if(!allAdmin()){state.tab='dashboard';return loadTabCore();}if(state.user.role==='super_admin'){const [a,h]=await Promise.all([api('audit'),api('audit/user-removals?page='+state.removalHistoryPage)]);state.audit=a.items;state.removalHistory=h;}else{state.audit=(await api('audit')).items;}renderAudit();break;
    default:state.tab='dashboard';return loadTabCore();
   }
 }catch(err){if(!state.user)return;shell(`<div class="card stack"><h2>เปิดข้อมูลไม่สำเร็จ</h2><p>${esc(err.message)}</p><button class="btn" id="retry">ลองใหม่</button></div>`);root.querySelector('#retry').onclick=()=>loadTab();}
}
async function start(){try{const status=await api('status');if(status.setup_required){renderLogin(true);return;}
 const me=await api('auth/me').catch(e=>{if(e.status===401)return null;throw e;});if(me?.user){state.user=me.user;applyRoute(location.hash);await loadTab(false,true);}else renderLogin();
 }catch(err){root.innerHTML=`<div class="login-bg"><div class="login-panel stack"><div class="brand brand-login">${brandMark()}<span>${schoolName}</span></div><h1>ขณะนี้ไม่สามารถเปิดระบบได้</h1><p class="warning-box">กรุณาลองใหม่อีกครั้ง หากยังพบปัญหาโปรดติดต่อผู้ดูแลระบบของโรงเรียน</p><button class="btn" id="retry-start">ลองอีกครั้ง</button></div></div>`;root.querySelector('#retry-start').onclick=start;}}
start();

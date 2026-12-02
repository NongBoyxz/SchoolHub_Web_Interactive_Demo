import {isMilitaryClub} from '../../public/app/assessment-policy.js';
// SchoolHub v1.6.3 — Cloudflare Pages Functions + D1. No student data is bundled in static assets.
const encoder = new TextEncoder();
const MAX_BODY = 90000;
const SESSION_SECONDS = 8 * 3600;
const sqlNow = () => new Date().toISOString();
const error = (message, status = 400, code = 'ERROR') => Object.assign(new Error(message), { status, code });
const id = () => crypto.randomUUID();
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
const randomHex = length => hex(crypto.getRandomValues(new Uint8Array(length)));
const sha256 = async text => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
async function passwordHash(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/.{2}/g), c => parseInt(c, 16));
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name:'PBKDF2', hash:'SHA-256', salt, iterations:100000 }, key, 256)));
}
function constantEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let diff = a.length ^ b.length;
  for (let i=0; i<Math.max(a.length,b.length); i++) diff |= (a.charCodeAt(i)||0) ^ (b.charCodeAt(i)||0);
  return diff === 0;
}
function json(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), { status, headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers} });
}
function cleanString(value, max=120) { return String(value??'').trim().slice(0,max); }
function required(value, title, max=120) {
  const s=cleanString(value,max);
  if(!s) throw error(`กรุณาระบุ${title}`);
  return s;
}
function validUsername(v) {
  const u=cleanString(v,50).toLowerCase();
  if (!/^[a-z0-9_.-]{4,50}$/.test(u)) throw error('ชื่อผู้ใช้ต้องเป็นอักษรอังกฤษ/ตัวเลข 4–50 ตัว');
  return u;
}
function validPassword(p) {
  if(typeof p!=='string'||p.length<12||p.length>128) throw error('รหัสผ่านต้องมีอย่างน้อย 12 ตัวอักษร และไม่เกิน 128 ตัว');
  return p;
}
async function body(request) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')) throw error('กรุณาส่งข้อมูล JSON');
  const raw=await request.text();
  if(encoder.encode(raw).byteLength>MAX_BODY) throw error('ข้อมูลใหญ่เกินกำหนด',413);
  try { const p=JSON.parse(raw); if(!p || Array.isArray(p) || typeof p!=='object') throw 0; return p; }
  catch { throw error('JSON ไม่ถูกต้อง'); }
}
function requireMethod(method, expected) { if(method!==expected) throw error('Method not allowed',405); }
function access(user, ...roles) { if(!user || !roles.includes(user.role)) throw error('ไม่มีสิทธิ์ดำเนินการ',403,'FORBIDDEN'); }
function isAdmin(user) { return user.role==='super_admin'||user.role==='admin'; }
function canImportExcel(user) { return isAdmin(user) || (user.role==='teacher' && user.can_import_excel===1); }
function canSyncExcel(user) { return isAdmin(user) || (user.role==='teacher' && user.can_import_excel===1 && user.can_sync_excel===1); }
function canClubImport(user) { return isAdmin(user) || (user.role==='teacher' && user.can_import_club_excel===1); }
function canClubSync(user) { return isAdmin(user) || (user.role==='teacher' && user.can_import_club_excel===1 && user.can_sync_club_excel===1); }
function cookieToken(request) { const m=/(?:^|;\s*)sh_session=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('cookie')||''); return m?.[1]||null; }
const cookie = (v, seconds=SESSION_SECONDS) => `sh_session=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`;
async function who(db, request) {
  const token = cookieToken(request);
  if(!token) return null;
  const hashed=await sha256(token);
  return await db.prepare(`SELECT u.id,u.username,u.display_name,u.role,u.active,u.can_import_excel,u.can_sync_excel,u.can_import_club_excel,u.can_sync_club_excel
    FROM sessions s JOIN users u ON s.user_id=u.id
    WHERE s.token_hash=? AND s.expires_at>? AND u.active=1`).bind(hashed,sqlNow()).first();
}
async function visibleRoom(db,user,roomId) {
  if(isAdmin(user)) return true;
  return !!(await db.prepare('SELECT 1 AS ok FROM teacher_rooms WHERE user_id=? AND room_id=?').bind(user.id,roomId).first());
}
async function visibleClub(db,user,clubId) {
  if(isAdmin(user)) return true;
  return !!(await db.prepare('SELECT 1 AS ok FROM teacher_clubs WHERE user_id=? AND club_id=?').bind(user.id,clubId).first());
}
async function studentVisible(db,user,s) { return isAdmin(user) || await visibleRoom(db,user,s.room_id) || (s.club_id && await visibleClub(db,user,s.club_id)); }
async function studentRow(db,studentId) {
  return db.prepare(`SELECT s.*,r.year AS room_year,r.grade,r.room_no FROM students s
    JOIN rooms r ON r.id=s.room_id WHERE s.id=?`).bind(studentId).first();
}
async function validatedClub(db,clubId,year) {
  if(clubId===null || clubId==='' || clubId===undefined) return null;
  const c=await db.prepare('SELECT * FROM clubs WHERE id=? AND year=? AND active=1').bind(clubId,year).first();
  if(!c) throw error('ชุมนุมปลายทางไม่มีหรือไม่เปิดใช้งาน');
  return c;
}
async function log(db,user,action,type,entityId,details={}) {
  await db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES (?,?,?,?,?,?)')
    .bind(user.id,action,type,entityId,JSON.stringify(details),sqlNow()).run();
}
async function login(db, request) {
  const p=await body(request); const username=validUsername(p.username); const password=String(p.password||'');
  const ip=cleanString(request.headers.get('CF-Connecting-IP')||'local',64);
  const key=await sha256(`${ip}:${username}`), now=Date.now();
  const attempt=await db.prepare('SELECT attempts,updated_at FROM login_attempts WHERE key=?').bind(key).first();
  if(attempt && Date.parse(attempt.updated_at)>now-15*60000 && attempt.attempts>=6) throw error('ลองรหัสผ่านมากเกินไป โปรดลองใหม่ใน 15 นาที',429,'RATE_LIMIT');
  const u=await db.prepare('SELECT * FROM users WHERE username=? AND active=1').bind(username).first();
  // Fixed amount of PBKDF2 work even if the username does not exist.
  const salt=u?.password_salt || '0'.repeat(32);
  const computed=await passwordHash(password||'not-a-password',salt);
  if(!u||!constantEqual(computed,u.password_hash)) {
    const next=(attempt&&Date.parse(attempt.updated_at)>now-15*60000?attempt.attempts:0)+1;
    await db.prepare(`INSERT INTO login_attempts(key,attempts,updated_at) VALUES(?,?,?)
      ON CONFLICT(key) DO UPDATE SET attempts=excluded.attempts,updated_at=excluded.updated_at`).bind(key,next,sqlNow()).run();
    throw error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',401,'LOGIN_FAILED');
  }
  await db.prepare('DELETE FROM login_attempts WHERE key=?').bind(key).run();
  const token=randomHex(32), expiry=new Date(Date.now()+SESSION_SECONDS*1000).toISOString();
  await db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)')
    .bind(await sha256(token),u.id,expiry,sqlNow()).run();
  return json({ok:true,user:{id:u.id,username:u.username,display_name:u.display_name,role:u.role,can_import_excel:u.can_import_excel,can_sync_excel:u.can_sync_excel,can_import_club_excel:u.can_import_club_excel,can_sync_club_excel:u.can_sync_club_excel}},200,{'Set-Cookie':cookie(token)});
}
async function setup(db,request,env) {
  const p=await body(request);
  const existing=await db.prepare('SELECT 1 AS yes FROM users LIMIT 1').first();
  if(existing) throw error('ตั้งค่า Super Admin ครั้งแรกไปแล้ว',409,'ALREADY_SETUP');
  if(!env.BOOTSTRAP_TOKEN || String(env.BOOTSTRAP_TOKEN).length<24) throw error('ยังไม่ได้ตั้งค่า BOOTSTRAP_TOKEN ใน Cloudflare',503,'NOT_CONFIGURED');
  if(!constantEqual(String(p.setupToken||''),String(env.BOOTSTRAP_TOKEN))) throw error('รหัสติดตั้งไม่ถูกต้อง',403,'FORBIDDEN');
  const username=validUsername(p.username), displayName=required(p.display_name,'ชื่อผู้ดูแล');
  const pwd=validPassword(p.password), salt=randomHex(16), uid=id();
  const hashed=await passwordHash(pwd,salt);
  // INSERT ... SELECT guarded by NOT EXISTS ensures concurrent setups cannot create two first users.
  const res=await db.prepare(`INSERT INTO users(id,username,display_name,role,password_salt,password_hash,created_at)
    SELECT ?,?,?,'super_admin',?,?,? WHERE NOT EXISTS(SELECT 1 FROM users)`)
    .bind(uid,username,displayName,salt,hashed,sqlNow()).run();
  if(!res.meta?.changes) throw error('บัญชีแรกถูกสร้างไปแล้ว',409);
  await log(db,{id:uid},'bootstrap','user',uid,{username});
  return json({ok:true,message:'สร้าง Super Admin แล้ว กรุณาเข้าสู่ระบบ'},201);
}
async function getDashboard(db,user) {
  if(isAdmin(user)) {
    const [students,clubs,rooms,teachers]=await db.batch([
      db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN club_id IS NULL THEN 1 ELSE 0 END),0) AS unassigned FROM students WHERE status='active' AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=students.id)"),
      db.prepare('SELECT COUNT(*) AS n FROM clubs WHERE active=1'),
      db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE year=(SELECT label FROM academic_years WHERE is_current=1 LIMIT 1)'),
      db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='teacher' AND active=1")
    ]);
    return {students:students.results[0].n,unassigned_clubs:students.results[0].unassigned,clubs:clubs.results[0].n,rooms:rooms.results[0].n,teachers:teachers.results[0].n};
  }
  const [st,cl,rm]=await db.batch([
    db.prepare(`SELECT COUNT(DISTINCT s.id) AS n, COALESCE(SUM(CASE WHEN s.club_id IS NULL THEN 1 ELSE 0 END),0) AS unassigned FROM students s WHERE s.status='active' AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
      AND (s.room_id IN (SELECT room_id FROM teacher_rooms WHERE user_id=?) OR
      s.club_id IN (SELECT club_id FROM teacher_clubs WHERE user_id=?))`).bind(user.id,user.id),
    db.prepare('SELECT COUNT(*) AS n FROM teacher_clubs WHERE user_id=?').bind(user.id),
    db.prepare('SELECT COUNT(*) AS n FROM teacher_rooms WHERE user_id=?').bind(user.id)
  ]);
  return {students:st.results[0].n,unassigned_clubs:st.results[0].unassigned,clubs:cl.results[0].n,rooms:rm.results[0].n,teachers:null};
}
async function listStudents(db,user,url) {
  const q=cleanString(url.searchParams.get('q'),100),roomId=cleanString(url.searchParams.get('room_id'),80);
  const clubId=cleanString(url.searchParams.get('club_id'),80), page=Math.max(1,Math.min(1000,Number(url.searchParams.get('page'))||1));
  const limit=50, where=["s.status='active'",'NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=s.id)']; const args=[];
  if(!isAdmin(user)) {where.push(`(s.room_id IN(SELECT room_id FROM teacher_rooms WHERE user_id=?) OR s.club_id IN(SELECT club_id FROM teacher_clubs WHERE user_id=?))`); args.push(user.id,user.id);}
  if(q){where.push(`(s.student_no LIKE ? OR s.first_name LIKE ? OR s.last_name LIKE ? OR (s.prefix||' '||s.first_name||' '||s.last_name) LIKE ?)`); args.push(`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`);}
  if(roomId){where.push('s.room_id=?'); args.push(roomId);}
  if(url.searchParams.get('unassigned')==='1'){where.push('s.club_id IS NULL');}
  else if(clubId){where.push('s.club_id=?'); args.push(clubId);}
  const stmt=db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,s.room_id,s.club_id,s.status,s.version,
     r.grade,r.room_no,r.year,c.name AS club_name,
     (CASE WHEN ?=1 OR s.room_id IN (SELECT room_id FROM teacher_rooms WHERE user_id=?) THEN 1 ELSE 0 END) AS can_edit_personal
    FROM students s JOIN rooms r ON r.id=s.room_id LEFT JOIN clubs c ON c.id=s.club_id
    WHERE ${where.join(' AND ')} ORDER BY r.grade,r.room_no,CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no LIMIT ? OFFSET ?`);
  const rows=await stmt.bind(isAdmin(user)?1:0,user.id,...args,limit,(page-1)*limit).all();
  const total=await db.prepare(`SELECT COUNT(*) AS n FROM students s WHERE ${where.join(' AND ')}`).bind(...args).first();
  return {items:rows.results,page,page_size:limit,total:total?.n||0};
}

// These endpoints return only the records permitted for the signed-in account.
// Never include student names/IDs in public HTML, JS, or workbook templates.
async function dashboardRooms(db,user) {
 const scope=isAdmin(user)?'1=1':'r.id IN(SELECT room_id FROM teacher_rooms WHERE user_id=?)';
 const args=isAdmin(user)?[]:[user.id];
 const rows=await db.prepare(`SELECT r.id,r.grade,r.room_no,r.year,COUNT(s.id) AS students
   FROM rooms r LEFT JOIN students s ON s.room_id=r.id AND s.status='active'
     AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
   WHERE r.year=(SELECT label FROM academic_years WHERE is_current=1 LIMIT 1) AND ${scope}
   GROUP BY r.id ORDER BY r.grade,r.room_no`).bind(...args).all();
 return {items:rows.results};
}
async function formsOptions(db,user) {
 const rooms=await db.prepare(`SELECT r.id,r.grade,r.room_no,r.year FROM rooms r
   WHERE r.year=(SELECT label FROM academic_years WHERE is_current=1 LIMIT 1) AND ${isAdmin(user)?'1=1':'r.id IN(SELECT room_id FROM teacher_rooms WHERE user_id=?)'}
   ORDER BY r.grade,r.room_no`).bind(...(isAdmin(user)?[]:[user.id])).all();
 const clubs=await db.prepare(`SELECT c.id,c.name,c.year FROM clubs c WHERE c.active=1
   AND ${isAdmin(user)?'1=1':'c.id IN(SELECT club_id FROM teacher_clubs WHERE user_id=?)'}
   ORDER BY c.name`).bind(...(isAdmin(user)?[]:[user.id])).all();
 return {rooms:rooms.results,clubs:clubs.results};
}
async function formsData(db,user,url) {
 const kind=required(url.searchParams.get('kind'),'ประเภทกิจกรรม',30);
 if(!['club','community','other','room','scout'].includes(kind))throw error('ประเภทแบบฟอร์มไม่ถูกต้อง');
 const targetId=required(url.searchParams.get('id'),'ห้องหรือชุมนุม',80);
 const term=Number(url.searchParams.get('term')||2);
 if(![1,2].includes(term))throw error('ภาคเรียนไม่ถูกต้อง');
 let label='',year=2569,roster;
 if(kind==='club') {
   const club=await db.prepare('SELECT id,name,year,active FROM clubs WHERE id=?').bind(targetId).first();
   if(!club||!club.active)throw error('ไม่พบชุมนุมที่เปิดใช้งาน',404);
   if(!await visibleClub(db,user,targetId))throw error('ไม่มีสิทธิ์ดาวน์โหลดรายชื่อนักเรียนของชุมนุมนี้',403,'FORBIDDEN');
   label=club.name;year=club.year;
   roster=await db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,r.grade,r.room_no
     FROM students s JOIN rooms r ON r.id=s.room_id WHERE s.club_id=? AND s.status='active'
     AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
     ORDER BY r.grade,r.room_no,CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no LIMIT 2000`).bind(targetId).all();
 } else {
   const room=await db.prepare('SELECT id,year,grade,room_no FROM rooms WHERE id=?').bind(targetId).first();
   if(!room)throw error('ไม่พบห้องเรียน',404);
   if(kind==='scout'&&room.grade>3)throw error('ลูกเสือสำหรับ ม.1–3 เท่านั้น',403);
   if(!await visibleRoom(db,user,targetId))throw error('ไม่มีสิทธิ์ดาวน์โหลดรายชื่อห้องนี้',403,'FORBIDDEN');
   label=`ม.${room.grade}/${room.room_no}`;year=room.year;
   roster=await db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,r.grade,r.room_no
     FROM students s JOIN rooms r ON r.id=s.room_id WHERE s.room_id=? AND s.status='active'
     AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
     ORDER BY CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no LIMIT 2000`).bind(targetId).all();
 }
 const sessions=[];let sessionCount=0;
 if(kind==='club'||kind==='room') {
   const seen=await db.prepare(`SELECT id,activity_date AS date FROM activity_sessions WHERE kind=? AND target_id=? AND term=? ORDER BY activity_date ASC LIMIT 200`).bind(kind,targetId,term).all();
   sessionCount=seen.results.length;
   for(const day of seen.results.slice(0,20)) {
     const statuses=await db.prepare(`SELECT student_id,status FROM activity_attendance WHERE session_id=? AND status IS NOT NULL`).bind(day.id).all();
     sessions.push({date:day.date,marks:statuses.results});
   }
 }
 if(kind==='community'||kind==='scout') {
   const table=kind==='scout'?'scout':'community';
   const seen=await db.prepare(`SELECT cs.id,cs.activity_date AS date FROM ${table}_sessions cs
     WHERE cs.room_id=? AND cs.term=? ORDER BY cs.activity_date ASC LIMIT 200`).bind(targetId,term).all();
   sessionCount=seen.results.length;
   // Absence of a row means 'ยังไม่ระบุ', NOT absence from school.
   for(const day of seen.results.slice(0,20)) {
     const statuses=await db.prepare(`SELECT a.student_id,a.status FROM ${table}_attendance a
        WHERE a.session_id=? AND a.status IS NOT NULL`).bind(day.id).all();
     sessions.push({date:day.date,marks:statuses.results});
   }
 }
 return {kind,label,year,term,students:roster.results,sessions,sessionCount};
}
function validRollNo(value) {
  if(value===undefined||value===null||String(value).trim()==='')return null;
  if(typeof value==='boolean'||!/^\d{1,3}$/.test(String(value).trim()))throw error('เลขที่ต้องเป็นจำนวนเต็ม 1–200');
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<1||n>200)throw error('เลขที่ต้องเป็นจำนวนเต็ม 1–200');
  return n;
}
async function createStudent(db,user,request) {
  const p=await body(request);
  const studentNo=required(p.student_no,'เลขประจำตัว',30), first=required(p.first_name,'ชื่อ',100);
  const last=required(p.last_name,'นามสกุล',100), roomId=required(p.room_id,'ห้องเรียน',80);
  const room=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(roomId).first();
  if(!room) throw error('ไม่พบห้องเรียน');
  if(!await visibleRoom(db,user,roomId)) throw error('ไม่มีสิทธิ์เพิ่มนักเรียนในห้องนี้',403);
  const club=await validatedClub(db,p.club_id,room.year), clubId=club?.id||null;
  if(clubId && !isAdmin(user) && !await visibleRoom(db,user,roomId)) throw error('ไม่มีสิทธิ์',403);
  const studentId=id(),now=sqlNow(),rollNo=validRollNo(p.roll_no);
  if(isAdmin(user)&&p.override_capacity===true&&cleanString(p.reason,200).length<5) throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษรเมื่ออนุญาตเกินโควตา');
  const override=isAdmin(user)&&p.override_capacity===true;
  const statement = db.prepare(`INSERT INTO students(id,student_no,roll_no,prefix,first_name,last_name,room_id,club_id,created_at,updated_at)
   SELECT ?,?,?,?,?,?,?,?,?,? WHERE ? IS NULL OR ?=1 OR
     (SELECT capacity FROM clubs WHERE id=?) IS NULL OR
     (SELECT COUNT(*) FROM students WHERE club_id=? AND status='active' AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=students.id)) < (SELECT capacity FROM clubs WHERE id=?)`)
   .bind(studentId,studentNo,rollNo,cleanString(p.prefix,20),first,last,roomId,clubId,now,now,clubId,override?1:0,clubId,clubId,clubId);
  try {
    const r=await statement.run();
    if(!r.meta?.changes) throw error('ชุมนุมเต็มแล้ว ไม่สามารถเพิ่มสมาชิกได้',409,'CLUB_FULL');
  } catch(e) { if(/UNIQUE constraint failed: students.room_id, students.roll_no/i.test(String(e)))throw error('เลขที่นี้มีนักเรียนในห้องแล้ว',409,'ROLL_DUPLICATE'); if(/UNIQUE constraint failed: students.student_no/i.test(String(e))) throw error('เลขประจำตัวนี้มีอยู่ในระบบแล้ว',409,'DUPLICATE'); throw e; }
  if(clubId) await db.prepare('INSERT INTO membership_history(student_id,old_club_id,new_club_id,actor_id,reason,at) VALUES(?,?,?,?,?,?)')
    .bind(studentId,null,clubId,user.id,cleanString(p.reason,200),now).run();
  await log(db,user,'create','student',studentId,{student_no:studentNo,room_id:roomId,club_id:clubId});
  return {id:studentId};
}
async function updateStudent(db,user,studentId,request) {
  const p=await body(request), current=await studentRow(db,studentId);
  if(!current||current.status!=='active'||await db.prepare('SELECT 1 FROM student_archives WHERE student_id=?').bind(studentId).first()) throw error('ไม่พบนักเรียนที่ใช้งานอยู่',404);
  if(!await studentVisible(db,user,current)) throw error('ไม่มีสิทธิ์เข้าถึงนักเรียน',403);
  if(!await visibleRoom(db,user,current.room_id)) throw error('เฉพาะครูประจำชั้นของนักเรียนหรือ Admin จึงแก้ข้อมูลส่วนตัวได้',403);
  const v=Number(p.version); if(!Number.isInteger(v)||v!==current.version) throw error('ข้อมูลมีการแก้ไขแล้ว กรุณาโหลดข้อมูลล่าสุด',409,'STALE');
  const next={student_no: p.student_no===undefined?current.student_no:required(p.student_no,'เลขประจำตัว',30),
    prefix:p.prefix===undefined?current.prefix:cleanString(p.prefix,20),
    first_name:p.first_name===undefined?current.first_name:required(p.first_name,'ชื่อ',100),
    last_name:p.last_name===undefined?current.last_name:required(p.last_name,'นามสกุล',100),
    room_id:p.room_id===undefined?current.room_id:required(p.room_id,'ห้องเรียน',80),
    roll_no:p.roll_no===undefined?(p.room_id!==undefined && p.room_id!==current.room_id?null:current.roll_no):validRollNo(p.roll_no),
    status:p.status===undefined?current.status:p.status};
  if(!isAdmin(user) && (next.room_id!==current.room_id||next.status!==current.status)) throw error('ย้ายห้องหรือเปลี่ยนสถานะเป็นสิทธิ์ของ Admin เท่านั้น',403);
  if(!['active','transferred','graduated'].includes(next.status)) throw error('สถานะไม่ถูกต้อง');
  const newRoom=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(next.room_id).first();
  if(!newRoom) throw error('ไม่พบห้องเรียน');
  if(current.club_id && newRoom.year!==current.room_year) throw error('กรุณาย้ายชุมนุมออกก่อนย้ายไปต่างปีการศึกษา');
  const now=sqlNow();
  const stmts=[
    db.prepare(`UPDATE students SET student_no=?,roll_no=?,prefix=?,first_name=?,last_name=?,room_id=?,status=?,version=version+1,updated_at=?
      WHERE id=? AND version=? AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=students.id)`).bind(next.student_no,next.roll_no,next.prefix,next.first_name,next.last_name,next.room_id,next.status,now,studentId,v),
    db.prepare(`INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at)
      SELECT ?,'update','student',?,?,? FROM students WHERE id=? AND version=? AND changes()>0`)
      .bind(user.id,studentId,JSON.stringify({old:{student_no:current.student_no,room_id:current.room_id,roll_no:current.roll_no,status:current.status},new:next}),now,studentId,v+1)
  ];
  try {const [r]=await db.batch(stmts); if(!r.meta?.changes) throw error('ข้อมูลมีการเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่',409,'STALE');}
  catch(e){if(/UNIQUE constraint failed: students.room_id, students.roll_no/i.test(String(e)))throw error('เลขที่นี้มีนักเรียนในห้องแล้ว',409,'ROLL_DUPLICATE'); if(/UNIQUE constraint failed: students.student_no/i.test(String(e))) throw error('เลขประจำตัวนี้มีอยู่ในระบบแล้ว',409,'DUPLICATE'); throw e;}
  return {ok:true,version:v+1};
}
async function transferClub(db,user,request) {
  const p=await body(request), s=await studentRow(db,required(p.student_id,'นักเรียน',80));
  if(!s||s.status!=='active'||await db.prepare('SELECT 1 FROM student_archives WHERE student_id=?').bind(s.id).first()) throw error('ไม่พบนักเรียนที่ใช้งานอยู่',404);
  if(!await studentVisible(db,user,s)) throw error('ไม่มีสิทธิ์',403);
  const v=Number(p.version);
  if(!Number.isInteger(v)||v!==s.version) throw error('ข้อมูลมีการเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่',409,'STALE');
  const newClub=await validatedClub(db,p.club_id,s.room_year), clubId=newClub?.id||null;
  if(s.club_id===clubId) throw error('นักเรียนอยู่ในชุมนุมนี้แล้ว');
  if(!isAdmin(user) && !(await visibleRoom(db,user,s.room_id) || (s.club_id && await visibleClub(db,user,s.club_id)) || (clubId && await visibleClub(db,user,clubId)))) throw error('ไม่มีสิทธิ์ย้ายสมาชิก',403);
  if(isAdmin(user)&&p.override_capacity===true&&cleanString(p.reason,200).length<5) throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษรเมื่ออนุญาตเกินโควตา');
  const override=isAdmin(user)&&p.override_capacity===true;
  const now=sqlNow(), reason=cleanString(p.reason,200);
  const capacityClause=clubId ? `AND (?=1 OR (SELECT capacity FROM clubs WHERE id=?) IS NULL OR (SELECT COUNT(*) FROM students WHERE club_id=? AND status='active' AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=students.id)) < (SELECT capacity FROM clubs WHERE id=?))` : '';
  const update=db.prepare(`UPDATE students SET club_id=?,version=version+1,updated_at=? WHERE id=? AND version=? AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=students.id) ${capacityClause}`);
  const params=clubId?[clubId,now,s.id,v,override?1:0,clubId,clubId,clubId]:[null,now,s.id,v];
  const [result] = await db.batch([
    update.bind(...params),
    db.prepare(`INSERT INTO membership_history(student_id,old_club_id,new_club_id,actor_id,reason,at)
      SELECT ?,?,?,?,?,? FROM students WHERE id=? AND version=? AND changes()>0`).bind(s.id,s.club_id,clubId,user.id,reason,now,s.id,v+1),
    db.prepare(`INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at)
      SELECT ?,'transfer','student',?,?,? FROM students WHERE id=? AND version=? AND changes()>0`)
      .bind(user.id,s.id,JSON.stringify({old_club_id:s.club_id,new_club_id:clubId,override:!!override,reason}),now,s.id,v+1)
  ]);
  if(!result.meta?.changes) throw error('ข้อมูลเปลี่ยนแล้วหรือชุมนุมเต็ม กรุณาตรวจสอบและลองใหม่',409,'STALE_OR_FULL');
  return {ok:true,version:v+1};
}
async function listArchivedStudents(db,user,url) {
  access(user,'super_admin','admin');
  const q=cleanString(url.searchParams.get('q'),100);
  const page=Math.max(1,Math.min(1000,Number(url.searchParams.get('page'))||1));
  const args=[], where=[];
  if(q){where.push('(s.student_no LIKE ? OR s.first_name LIKE ? OR s.last_name LIKE ?)');args.push(`%${q}%`,`%${q}%`,`%${q}%`);}
  const result=await db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,s.room_id,s.club_id,s.status,s.version,
     r.grade,r.room_no,r.year,a.archived_at,a.reason,a.archived_by,u.display_name AS archived_by_name
     FROM student_archives a JOIN students s ON s.id=a.student_id
     JOIN rooms r ON r.id=s.room_id JOIN users u ON u.id=a.archived_by
     ${where.length?'WHERE '+where.join(' AND '):''}
     ORDER BY a.archived_at DESC,s.student_no LIMIT 50 OFFSET ?`).bind(...args, (page-1)*50).all();
  return {items:result.results,page,page_size:50};
}
async function archiveStudent(db,user,studentId,request) {
  access(user,'super_admin','admin');
  const p=await body(request), student=await studentRow(db,studentId);
  if(!student||student.status!=='active') throw error('ไม่พบนักเรียนที่ใช้งานอยู่',404);
  const version=Number(p.version);
  if(!Number.isInteger(version)||student.version!==version) throw error('ข้อมูลมีการเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่',409,'STALE');
  const already=await db.prepare('SELECT 1 FROM student_archives WHERE student_id=?').bind(studentId).first();
  if(already) throw error('นักเรียนถูกนำออกจากรายการแล้ว',409,'ALREADY_ARCHIVED');
  const reason=required(p.reason,'เหตุผลการนำออก',200);
  if(reason.length<5) throw error('กรุณากรอกเหตุผลการนำออกอย่างน้อย 5 ตัวอักษร');
  const at=sqlNow();
  const [updated,archived]=await db.batch([
    db.prepare(`UPDATE students SET version=version+1,updated_at=? WHERE id=? AND version=? AND status='active'
      AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=students.id)`).bind(at,studentId,version),
    db.prepare(`INSERT INTO student_archives(student_id,archived_at,archived_by,reason)
      SELECT s.id,?,?,? FROM students s WHERE s.id=? AND s.version=? AND changes()>0`)
      .bind(at,user.id,reason,studentId,version+1),
    db.prepare(`INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at)
      SELECT ?,'archive','student',?,?,? FROM students WHERE id=? AND version=? AND changes()>0`)
      .bind(user.id,studentId,JSON.stringify({reason,old_version:version}),at,studentId,version+1)
  ]).then(result=>result.slice(0,2));
  if(!updated.meta?.changes||!archived.meta?.changes) throw error('ข้อมูลนักเรียนถูกแก้ไขไปแล้ว กรุณาโหลดใหม่',409,'STALE');
  return {ok:true,version:version+1};
}
async function restoreStudent(db,user,studentId,request) {
  access(user,'super_admin','admin');
  const p=await body(request), student=await studentRow(db,studentId);
  if(!student) throw error('ไม่พบข้อมูลนักเรียน',404);
  const version=Number(p.version);
  if(!Number.isInteger(version)||version!==student.version) throw error('ข้อมูลมีการเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่',409,'STALE');
  const archived=await db.prepare('SELECT * FROM student_archives WHERE student_id=?').bind(studentId).first();
  if(!archived) throw error('นักเรียนไม่ได้อยู่ในรายการที่นำออก',409,'NOT_ARCHIVED');
  // Restoring an old membership cannot silently exceed a club's capacity.
  let needsOverride=false;
  if(student.club_id){
    const cap=await db.prepare(`SELECT c.capacity,COUNT(s.id) AS members FROM clubs c LEFT JOIN students s
      ON s.club_id=c.id AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
      WHERE c.id=? GROUP BY c.id`).bind(student.club_id).first();
    needsOverride=cap?.capacity!==null && cap?.capacity!==undefined && Number(cap.members)>=Number(cap.capacity);
  }
  const reason=cleanString(p.reason,200);
  if(needsOverride && !(p.override_capacity===true && reason.length>=5))
    throw error('ชุมนุมเดิมเต็มแล้ว ต้องติ๊กอนุญาตเพิ่มเกินโควตาและระบุเหตุผลอย่างน้อย 5 ตัวอักษร',409,'CLUB_FULL');
  if(p.override_capacity===true && reason.length<5) throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษร');
  const now=sqlNow();
  const override=needsOverride && p.override_capacity===true && reason.length>=5;
  const clubCapacityClause=student.club_id?`AND (?=1 OR (SELECT capacity FROM clubs WHERE id=?) IS NULL OR
      (SELECT COUNT(*) FROM students s WHERE s.club_id=? AND s.status='active' AND NOT EXISTS
       (SELECT 1 FROM student_archives a WHERE a.student_id=s.id)) < (SELECT capacity FROM clubs WHERE id=?))`:'';
  const capacityParams=student.club_id?[override?1:0,student.club_id,student.club_id,student.club_id]:[];
  const [updated,unarchived]=await db.batch([
    db.prepare(`UPDATE students SET version=version+1,updated_at=? WHERE id=? AND version=?
      AND EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=students.id)
      ${clubCapacityClause}`).bind(now,studentId,version,...capacityParams),
    db.prepare(`DELETE FROM student_archives WHERE student_id=? AND EXISTS
      (SELECT 1 FROM students WHERE id=? AND version=?) AND changes()>0`).bind(studentId,studentId,version+1),
    db.prepare(`INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at)
      SELECT ?,'restore','student',?,?,? FROM students WHERE id=? AND version=? AND changes()>0`)
      .bind(user.id,studentId,JSON.stringify({archived_at:archived.archived_at,archive_reason:archived.reason,override_capacity:needsOverride,reason}),now,studentId,version+1)
  ]).then(result=>result.slice(0,2));
  if(!updated.meta?.changes||!unarchived.meta?.changes) throw error('ข้อมูลนักเรียนถูกแก้ไขไปแล้ว กรุณาโหลดใหม่',409,'STALE');
  return {ok:true,version:version+1};
}
async function listClubs(db,user) {
  const where=isAdmin(user)?'1=1':'(c.id IN(SELECT club_id FROM teacher_clubs WHERE user_id=?) OR c.id IN(SELECT club_id FROM students WHERE room_id IN(SELECT room_id FROM teacher_rooms WHERE user_id=?)))';
  const args=isAdmin(user)?[]:[user.id,user.id];
  const rows=await db.prepare(`SELECT c.id,c.year,c.name,c.capacity,c.active,COUNT(s.id) AS members
    FROM clubs c LEFT JOIN students s ON s.club_id=c.id AND s.status='active' AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
    WHERE ${where} GROUP BY c.id ORDER BY c.year DESC,c.name`).bind(...args).all();
  return rows.results;
}
async function clubSave(db,user,request,clubId) {
  access(user,'super_admin','admin'); const p=await body(request);
  const name=required(p.name,'ชื่อชุมนุม',140), year=Number(p.year||2569);
  if(!Number.isInteger(year)||year<2500||year>2700) throw error('ปีการศึกษาไม่ถูกต้อง');
  const capacity=p.capacity===null||p.capacity===''||p.capacity===undefined?null:Number(p.capacity);
  if(capacity!==null&&(!Number.isInteger(capacity)||capacity<=0||capacity>10000)) throw error('จำนวนสูงสุดไม่ถูกต้อง');
  if(clubId){
    const current=await db.prepare('SELECT * FROM clubs WHERE id=?').bind(clubId).first();
    if(!current) throw error('ไม่พบชุมนุม',404);
    const active=p.active===undefined?current.active:(p.active?1:0);
    const r=await db.prepare('UPDATE clubs SET name=?,capacity=?,active=? WHERE id=?').bind(name,capacity,active,clubId).run();
    await log(db,user,'update','club',clubId,{name,capacity,active}); return {ok:!!r.meta?.changes,id:clubId};
  }
  const existsYear=await db.prepare('SELECT 1 AS ok FROM academic_years WHERE label=?').bind(year).first();
  if(!existsYear) throw error('ยังไม่มีปีการศึกษานี้');
  const cId=id();
  try{await db.prepare('INSERT INTO clubs(id,year,name,capacity) VALUES(?,?,?,?)').bind(cId,year,name,capacity).run();}
  catch(e){if(/UNIQUE/i.test(String(e))) throw error('มีชุมนุมชื่อนี้อยู่ในปีการศึกษาแล้ว',409);throw e;}
  await log(db,user,'create','club',cId,{year,name,capacity}); return {ok:true,id:cId};
}
async function listRooms(db,user) {
  const where=isAdmin(user)?'1=1':'id IN(SELECT room_id FROM teacher_rooms WHERE user_id=?)';
  const args=isAdmin(user)?[]:[user.id];
  const results=await db.prepare(`SELECT id,year,grade,room_no FROM rooms WHERE ${where} ORDER BY year DESC,grade,room_no`).bind(...args).all();
  return results.results;
}
async function listUsers(db,user) {
  access(user,'super_admin','admin');
  const users=await db.prepare('SELECT id,username,display_name,role,active,can_import_excel,can_sync_excel,can_import_club_excel,can_sync_club_excel,created_at FROM users WHERE purged_at IS NULL ORDER BY active DESC,role,display_name').all();
  const trs=await db.prepare('SELECT user_id,room_id FROM teacher_rooms').all();
  const tcs=await db.prepare('SELECT user_id,club_id FROM teacher_clubs').all();
  return {users:users.results,teacher_rooms:trs.results,teacher_clubs:tcs.results};
}
async function addUser(db,user,request) {
  access(user,'super_admin','admin');const p=await body(request);
  const role=cleanString(p.role,20)||'teacher';
  if(!['teacher','admin','super_admin'].includes(role)) throw error('บทบาทไม่ถูกต้อง');
  if(user.role!=='super_admin'&&role!=='teacher') throw error('มีเพียง Super Admin ที่สร้างบัญชี Admin ได้',403);
  const username=validUsername(p.username),displayName=required(p.display_name,'ชื่อผู้ใช้'),pwd=validPassword(p.password),salt=randomHex(16),userId=id();
  try{await db.prepare('INSERT INTO users(id,username,display_name,role,password_salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?)')
    .bind(userId,username,displayName,role,salt,await passwordHash(pwd,salt),sqlNow()).run();}
  catch(e){if(/UNIQUE/i.test(String(e))) throw error('ชื่อผู้ใช้นี้มีอยู่แล้ว',409);throw e;}
  await log(db,user,'create','user',userId,{username,role});return {id:userId,ok:true};
}
// SchoolHub 1.6.1: Accounts are deactivated rather than physically removed, because
// attendance and audit history have foreign keys to users(id). Only a Super Admin
// may remove or restore an account. Both operations are transactional.
async function removeUser(db, actor, userId, request) {
  access(actor,'super_admin');
  if(actor.id===userId) throw error('ไม่สามารถลบบัญชีของตนเองได้',403,'SELF_DELETE');
  const p=await body(request);
  const reason=required(p.reason,'เหตุผลในการลบบัญชี',300);
  if(reason.length<5) throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษร');
  const target=await db.prepare('SELECT id,username,display_name,role,active FROM users WHERE id=? AND purged_at IS NULL').bind(userId).first();
  if(!target) throw error('ไม่พบบัญชีผู้ใช้',404,'NOT_FOUND');
  if(target.active!==1) throw error('บัญชีถูกนำออกแล้ว',409,'ALREADY_REMOVED');
  if(String(p.confirm_username||'').trim().toLowerCase()!==target.username.toLowerCase())
    throw error('กรุณาพิมพ์ชื่อผู้ใช้ให้ตรงเพื่อยืนยันการลบบัญชี',400,'CONFIRM_USERNAME');
  if(target.role==='super_admin') {
    const count=await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='super_admin' AND active=1").first();
    if(count.n<=1) throw error('ไม่สามารถลบ Super Admin คนสุดท้ายได้',409,'LAST_SUPER_ADMIN');
  }
  const now=sqlNow();
  const guard=`EXISTS(SELECT 1 FROM users WHERE id=? AND username=? AND active=1 AND id<>?)
    AND (COALESCE((SELECT role FROM users WHERE id=?),'')<>'super_admin' OR
      (SELECT COUNT(*) FROM users WHERE role='super_admin' AND active=1)>1)`;
  const statements=[
    checkGuard(db,guard,[target.id,target.username,actor.id,target.id]),
    db.prepare('UPDATE users SET active=0,can_import_excel=0,can_sync_excel=0,can_import_club_excel=0,can_sync_club_excel=0 WHERE id=?').bind(target.id),
    db.prepare('DELETE FROM sessions WHERE user_id=?').bind(target.id),
    db.prepare('DELETE FROM teacher_rooms WHERE user_id=?').bind(target.id),
    db.prepare('DELETE FROM teacher_clubs WHERE user_id=?').bind(target.id),
    db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
      .bind(actor.id,'remove_user','user',target.id,JSON.stringify({username:target.username,display_name:target.display_name,role:target.role,reason}),now),
    db.prepare('DELETE FROM excel_import_guard')
  ];
  try { await db.batch(statements); }
  catch(e) {
    if(/CHECK constraint failed/i.test(String(e))) throw error('บัญชีหรือสิทธิ์เปลี่ยนแปลงแล้ว กรุณาโหลดหน้าบัญชีใหม่',409,'STALE_ACCOUNT');
    throw e;
  }
  return {ok:true,removed:true,user_id:target.id};
}
async function restoreUser(db,actor,userId,request){
  access(actor,'super_admin');
  const p=await body(request);
  const reason=required(p.reason,'เหตุผลในการกู้คืนบัญชี',300);
  if(reason.length<5) throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษร');
  const target=await db.prepare('SELECT id,username,display_name,role,active FROM users WHERE id=? AND purged_at IS NULL').bind(userId).first();
  if(!target) throw error('ไม่พบบัญชีผู้ใช้',404,'NOT_FOUND');
  if(target.active!==0) throw error('บัญชีนี้ยังเปิดใช้งานอยู่',409,'ALREADY_ACTIVE');
  if(String(p.confirm_username||'').trim().toLowerCase()!==target.username.toLowerCase())
    throw error('กรุณาพิมพ์ชื่อผู้ใช้ให้ตรงเพื่อยืนยันการกู้คืน',400,'CONFIRM_USERNAME');
  const statements=[
    checkGuard(db,'EXISTS(SELECT 1 FROM users WHERE id=? AND active=0)',[target.id]),
    db.prepare('UPDATE users SET active=1,can_import_excel=0,can_sync_excel=0,can_import_club_excel=0,can_sync_club_excel=0 WHERE id=?').bind(target.id),
    db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
      .bind(actor.id,'restore_user','user',target.id,JSON.stringify({username:target.username,role:target.role,reason,permissions_reset:true}),sqlNow()),
    db.prepare('DELETE FROM excel_import_guard')
  ];
  try{await db.batch(statements);}
  catch(e){if(/CHECK constraint failed/i.test(String(e)))throw error('สถานะบัญชีเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่',409,'STALE_ACCOUNT');throw e;}
  return {ok:true,restored:true,permissions_reset:true};
}
// v1.6.3: This removes a disabled account permanently from the account UI
// and prevents login/restore. D1 foreign keys keep a pseudonymous tombstone
// row for actor attribution in historical activity; this is NOT a physical
// erasure of all records or database backups.
async function purgeRemovedAccount(db, actor, userId, request) {
  access(actor,'super_admin');
  if(actor.id===userId) throw error('ไม่สามารถลบบัญชีของตัวเองได้',403,'SELF_DELETE');
  const p=await body(request);
  if(p.confirm!=='ลบถาวร') throw error('กรุณาพิมพ์คำว่า ลบถาวร เพื่อยืนยัน',400,'CONFIRM_REQUIRED');
  const reason=required(p.reason,'เหตุผลในการลบถาวร',300);
  if(reason.length<5) throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษร',400);
  const target=await db.prepare('SELECT id,username,active FROM users WHERE id=? AND purged_at IS NULL').bind(userId).first();
  if(!target) throw error('ไม่พบบัญชีในรายการที่นำออกแล้ว',404,'NOT_FOUND');
  if(target.active!==0) throw error('ต้องนำบัญชีออกจากการใช้งานก่อนจึงลบถาวรได้',409,'ACCOUNT_ACTIVE');
  if(String(p.confirm_username||'').trim().toLowerCase()!==target.username.toLowerCase())
    throw error('กรุณาพิมพ์ชื่อผู้ใช้ให้ตรงเพื่อยืนยัน',400,'CONFIRM_USERNAME');
  const at=sqlNow(), placeholder='purged_'+randomHex(16), salt=randomHex(16), password=randomHex(32);
  try {
    await db.batch([
      checkGuard(db,`EXISTS(SELECT 1 FROM users WHERE id=? AND role='super_admin' AND active=1)
        AND EXISTS(SELECT 1 FROM users WHERE id=? AND username=? AND active=0 AND purged_at IS NULL)`,
        [actor.id,target.id,target.username]),
      db.prepare(`UPDATE users SET username=?,display_name='บัญชีที่ลบถาวร',password_salt=?,password_hash=?,
        active=0,can_import_excel=0,can_sync_excel=0,can_import_club_excel=0,can_sync_club_excel=0,purged_at=?
        WHERE id=? AND active=0 AND purged_at IS NULL`).bind(placeholder,salt,password,at,target.id),
      db.prepare('DELETE FROM sessions WHERE user_id=?').bind(target.id),
      db.prepare('DELETE FROM teacher_rooms WHERE user_id=?').bind(target.id),
      db.prepare('DELETE FROM teacher_clubs WHERE user_id=?').bind(target.id),
      db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
        .bind(actor.id,'permanently_remove_account','user',target.id,JSON.stringify({reason,irreversible:true,tombstone:true}),at),
      db.prepare('DELETE FROM excel_import_guard')
    ]);
  }catch(e) {
    if(/CHECK constraint failed/i.test(String(e))) throw error('สถานะบัญชีเปลี่ยนไป กรุณาโหลดใหม่',409,'STALE_ACCOUNT');
    throw e;
  }
  return {ok:true,removed_permanently:true,can_restore:false};
}
// SchoolHub 1.6.2 — Super Admin may permanently remove ONE account-removal
// audit entry. Keep a minimal separate purge event for accountability; never
// delete a users row or unrelated attendance, assignments or audit records.
async function listUserRemovalHistory(db, actor, url) {
  access(actor,'super_admin');
  const page=Number(url.searchParams.get('page')||1);
  if(!Number.isSafeInteger(page)||page<1||page>100000) throw error('หน้ารายการไม่ถูกต้อง');
  const count=await db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action='remove_user' AND entity_type='user'").first();
  const rows=await db.prepare(`SELECT a.id,a.at,a.entity_id,a.details,actor.display_name AS actor,
    target.username AS current_username,target.active AS current_active
    FROM audit_log a JOIN users actor ON actor.id=a.actor_id
    LEFT JOIN users target ON target.id=a.entity_id
    WHERE a.action='remove_user' AND a.entity_type='user'
    ORDER BY a.id DESC LIMIT 50 OFFSET ?`).bind((page-1)*50).all();
  return {items:rows.results,total:Number(count?.n||0),page,page_size:50};
}
async function purgeUserRemovalHistory(db, actor, auditId, request) {
  access(actor,'super_admin');
  const logId=Number(auditId);
  if(!/^[1-9]\d{0,14}$/.test(String(auditId))||!Number.isSafeInteger(logId))throw error('รหัสประวัติไม่ถูกต้อง');
  const p=await body(request);
  if(p.confirm!=='ลบประวัติ')throw error('กรุณาพิมพ์คำว่า ลบประวัติ เพื่อยืนยัน',400,'CONFIRM_REQUIRED');
  const reason=required(p.reason,'เหตุผลในการลบประวัติ',300);
  if(reason.length<5)throw error('กรุณากรอกเหตุผลอย่างน้อย 5 ตัวอักษร');
  const existing=await db.prepare("SELECT id FROM audit_log WHERE id=? AND action='remove_user' AND entity_type='user'").bind(logId).first();
  if(!existing)throw error('ไม่พบประวัติการลบบัญชีรายการนี้',404,'NOT_FOUND');
  const at=sqlNow();
  try {
    await db.batch([
      checkGuard(db,"EXISTS(SELECT 1 FROM users WHERE id=? AND role='super_admin' AND active=1) AND EXISTS(SELECT 1 FROM audit_log WHERE id=? AND action='remove_user' AND entity_type='user')",[actor.id,logId]),
      db.prepare("DELETE FROM audit_log WHERE id=? AND action='remove_user' AND entity_type='user'").bind(logId),
      db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
        .bind(actor.id,'purge_user_removal_history','audit_log',String(logId),JSON.stringify({reason,purged_audit_id:logId}),at),
      db.prepare('DELETE FROM excel_import_guard')
    ]);
  }catch(e){
    if(/CHECK constraint failed/i.test(String(e))) throw error('ประวัติหรือสิทธิ์เปลี่ยนแล้ว กรุณาโหลดรายการใหม่',409,'STALE_AUDIT');
    throw e;
  }
  return {ok:true,deleted_audit_id:logId};
}
async function assignTeacher(db,user,request) {
  access(user,'super_admin','admin');const p=await body(request);
  const target=await db.prepare("SELECT id,role,can_import_excel,can_sync_excel,can_import_club_excel,can_sync_club_excel FROM users WHERE id=? AND role='teacher' AND active=1").bind(p.user_id).first();
  if(!target) throw error('ไม่พบบัญชีครู');
  if(!Array.isArray(p.room_ids)||!Array.isArray(p.club_ids)||p.room_ids.length>50||p.club_ids.length>1) throw error('ข้อมูลมอบหมายไม่ถูกต้อง (ครูรับชุมนุมได้หนึ่งชุมนุม)');
  if(p.can_import_excel!==undefined && typeof p.can_import_excel!=='boolean')throw error('สิทธิ์นำเข้า Excel ต้องเป็น true/false');
  if(p.can_sync_excel!==undefined && typeof p.can_sync_excel!=='boolean')throw error('สิทธิ์ซิงก์ Excel ต้องเป็น true/false');
  const canImport=p.can_import_excel===undefined?!!target.can_import_excel:p.can_import_excel;
  const canSync=p.can_sync_excel===undefined?!!target.can_sync_excel:p.can_sync_excel;
  if(canSync&&!canImport)throw error('ต้องเปิดสิทธิ์นำเข้าก่อน จึงอนุญาตให้ซิงก์ทั้งห้องได้');
  if(p.can_import_club_excel!==undefined && typeof p.can_import_club_excel!=='boolean')throw error('สิทธิ์นำเข้าสมาชิกชุมนุมต้องเป็น true/false');
  if(p.can_sync_club_excel!==undefined && typeof p.can_sync_club_excel!=='boolean')throw error('สิทธิ์ซิงก์สมาชิกชุมนุมต้องเป็น true/false');
  const clubImport=p.can_import_club_excel===undefined?!!target.can_import_club_excel:p.can_import_club_excel;
  const clubSync=p.can_sync_club_excel===undefined?!!target.can_sync_club_excel:p.can_sync_club_excel;
  if(clubSync&&!clubImport)throw error('ต้องอนุญาตนำเข้าสมาชิกชุมนุมก่อนเปิดสิทธิ์ซิงก์');
  const roomIds=[...new Set(p.room_ids.map(v=>String(v)))],clubIds=[...new Set(p.club_ids.map(v=>String(v)))];
  for(const r of roomIds)if(!await db.prepare('SELECT 1 AS ok FROM rooms WHERE id=?').bind(r).first())throw error('ไม่พบห้องเรียน '+r);
  for(const c of clubIds)if(!await db.prepare('SELECT 1 AS ok FROM clubs WHERE id=? AND active=1').bind(c).first())throw error('ไม่พบชุมนุม '+c);
  const statements=[checkGuard(db,"EXISTS(SELECT 1 FROM users WHERE id=? AND role='teacher' AND active=1)",[target.id]),db.prepare('DELETE FROM teacher_rooms WHERE user_id=?').bind(target.id),db.prepare('DELETE FROM teacher_clubs WHERE user_id=?').bind(target.id),
    db.prepare('UPDATE users SET can_import_excel=?,can_sync_excel=?,can_import_club_excel=?,can_sync_club_excel=? WHERE id=?').bind(canImport?1:0,canSync?1:0,clubImport?1:0,clubSync?1:0,target.id)];
  for(const r of roomIds) statements.push(db.prepare('INSERT INTO teacher_rooms(user_id,room_id) VALUES(?,?)').bind(target.id,r));
  for(const c of clubIds) statements.push(db.prepare('INSERT INTO teacher_clubs(user_id,club_id) VALUES(?,?)').bind(target.id,c));
  statements.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
    .bind(user.id,'assign','user',target.id,JSON.stringify({rooms:roomIds,clubs:clubIds,can_import_excel:canImport,can_sync_excel:canSync,can_import_club_excel:clubImport,can_sync_club_excel:clubSync}),sqlNow()));
  statements.push(db.prepare('DELETE FROM excel_import_guard'));
  try { await db.batch(statements); } catch(e){
    if(/CHECK constraint failed/i.test(String(e))) throw error('บัญชีถูกนำออกหรือสิทธิ์เปลี่ยนแล้ว กรุณาโหลดข้อมูลใหม่',409,'STALE_ACCOUNT');
    throw e;
  }
  return {ok:true};
}
async function exportStudents(db,user) {
  const all=[];
  // No pagination bypass: teachers can export only records visible to their assignments.
  const where=isAdmin(user)?'1=1':'(s.room_id IN(SELECT room_id FROM teacher_rooms WHERE user_id=?) OR s.club_id IN(SELECT club_id FROM teacher_clubs WHERE user_id=?))';
  const args=isAdmin(user)?[]:[user.id,user.id];
  const list=await db.prepare(`SELECT s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,r.year,r.grade,r.room_no,c.name AS club_name
    FROM students s JOIN rooms r ON s.room_id=r.id LEFT JOIN clubs c ON c.id=s.club_id
    WHERE ${where} AND s.status='active' AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=s.id) ORDER BY r.grade,r.room_no,CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no`).bind(...args).all();
  const safe = v => { const s=String(v??''); return /^[\s]*[=+\-@\t\r]/.test(s)?`'${s}`:s; };
  const quoted = v => `"${safe(v).replaceAll('"','""')}"`;
  all.push(['เลขที่','เลขประจำตัว','คำนำหน้า','ชื่อ','นามสกุล','ปีการศึกษา','ระดับชั้น','ห้อง','ชุมนุม'].map(quoted).join(','));
  for(const s of list.results) all.push([s.roll_no,s.student_no,s.prefix,s.first_name,s.last_name,s.year,s.grade,s.room_no,s.club_name].map(quoted).join(','));
  return new Response('\uFEFF'+all.join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="schoolhub-students.csv"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
// SchoolHub v1.4 XLSX/CSV import: admin or explicitly permitted homeroom teachers only.
// No XLSX file bytes are ever stored in public assets or in D1.
const IMPORT_MAX_ROWS = 120;
const normalizeClubName = v => cleanString(v,120).normalize('NFKC').replace(/\s+/g,' ').toLocaleLowerCase('th');
function parseImportRows(raw) {
  if(!Array.isArray(raw)||raw.length===0||raw.length>IMPORT_MAX_ROWS) throw error(`กรุณาเลือกข้อมูล 1–${IMPORT_MAX_ROWS} แถวต่อห้องเรียน`);
  return raw.map((item,i)=>{
    if(!item||typeof item!=='object'||Array.isArray(item))throw error(`รูปแบบข้อมูลแถว ${i+2} ไม่ถูกต้อง`);
    const get=(key,max)=>{const value=item[key]; if(typeof value!=='string' && typeof value!=='number' && value!==undefined && value!==null)throw error(`ข้อมูลแถว ${i+2} ไม่ถูกต้อง: ${key}`);
      const str=String(value??'').trim().normalize('NFC');if(str.length>max)throw error(`ข้อมูลแถว ${i+2} ยาวเกินกำหนด: ${key}`);return str;};
    const sourceLine=item.source_line===undefined?i+2:Number(item.source_line);
    if(!Number.isInteger(sourceLine)||sourceLine<2||sourceLine>2000)throw error(`หมายเลขแถวต้นฉบับไม่ถูกต้อง: รายการ ${i+1}`);
    return {line:sourceLine,student_no:get('student_no',30),prefix:get('prefix',20),first_name:get('first_name',100),last_name:get('last_name',100),club_name:get('club_name',120)};
  });
}
function previewRowLine(entry,action,detail='') {return {line:entry.line,student_no:entry.student_no,student_name:[entry.prefix,entry.first_name,entry.last_name].filter(Boolean).join(' '),action,detail};}
async function importPlan(db,user,p) {
  if(!canImportExcel(user))throw error('บัญชีนี้ไม่ได้รับสิทธิ์นำเข้า Excel',403,'IMPORT_PERMISSION');
  const roomId=required(p.room_id,'ห้องเรียน',80), mode=cleanString(p.mode,20);
  if(!['merge','sync'].includes(mode)) throw error('กรุณาเลือกโหมดเพิ่ม/อัปเดต หรือซิงก์ทั้งห้อง');
  if(mode==='sync'&&!canSyncExcel(user))throw error('ครูยังไม่ได้รับสิทธิ์ซิงก์ทั้งห้อง',403,'SYNC_PERMISSION');
  if(!isAdmin(user) && p.override_capacity===true)throw error('อนุญาตเพิ่มเกินโควตาได้เฉพาะ Admin',403,'FORBIDDEN');
  if(!isAdmin(user) && !(await visibleRoom(db,user,roomId)))throw error('นำเข้าได้เฉพาะห้องเรียนที่ได้รับมอบหมาย',403,'ROOM_SCOPE');
  const rows=parseImportRows(p.rows);
  const room=await db.prepare('SELECT id,year,grade,room_no FROM rooms WHERE id=?').bind(roomId).first();
  if(!room) throw error('ไม่พบห้องเรียน');
  const existing=await db.prepare(`SELECT s.id,s.student_no,s.prefix,s.first_name,s.last_name,s.club_id,s.room_id,s.version,s.status,a.student_id AS archived
    FROM students s LEFT JOIN student_archives a ON a.student_id=s.id WHERE s.room_id=? OR s.student_no IN (${rows.map(()=>'?').join(',')})`)
    .bind(roomId,...rows.map(r=>r.student_no)).all();
  const allStudents=existing.results||[],byNo=new Map(allStudents.map(s=>[s.student_no,s]));
  const [clubsResult,countResult]=await Promise.all([
    db.prepare('SELECT id,name,capacity,active,year FROM clubs WHERE year=?').bind(room.year).all(),
    db.prepare(`SELECT s.club_id AS id,COUNT(*) AS n FROM students s WHERE s.status='active' AND s.club_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM student_archives a WHERE a.student_id=s.id) GROUP BY s.club_id`).all()
  ]);
  const clubs=clubsResult.results||[], clubMap=new Map(clubs.filter(c=>c.active).map(c=>[normalizeClubName(c.name),c]));
  const counts=new Map((countResult.results||[]).map(c=>[c.id,Number(c.n)]));
  const seen=new Map(),items=[],errors=[],ops=[],deltas=new Map();
  const delta=(club,n)=>{if(club)deltas.set(club,(deltas.get(club)||0)+n);};
  for(const row of rows){
    const issues=[];
    if(!row.student_no)issues.push('ไม่มีเลขประจำตัวนักเรียน');
    if(!row.first_name)issues.push('ไม่มีชื่อ');
    if(!row.last_name)issues.push('ไม่มีนามสกุล');
    if(row.student_no){if(seen.has(row.student_no))issues.push(`เลขประจำตัวซ้ำภายในไฟล์ (ปรากฏครั้งแรกที่แถว ${seen.get(row.student_no)})`);else seen.set(row.student_no,row.line);}
    const current=byNo.get(row.student_no);
    if(current&&current.room_id!==roomId)issues.push('เลขประจำตัวนี้อยู่คนละห้อง ต้องย้ายห้องจากเมนูนักเรียนก่อน');
    if(current&&(current.archived||current.status!=='active'))issues.push('เลขประจำตัวนี้ไม่อยู่ในสถานะใช้งาน ต้องกู้คืนหรือแก้สถานะก่อน');
    const clubRaw=row.club_name.trim();
    let clubId=null;
    if(clubRaw && clubRaw!=='-'){
      const club=clubMap.get(normalizeClubName(clubRaw));
      if(!club)issues.push(`ไม่พบชุมนุมที่เปิดใช้งาน: ${clubRaw} (ให้สร้างหรือแก้ชื่อก่อน)`);
      else clubId=club.id;
    }else if(current && !clubRaw){ clubId=current.club_id; } // blank means preserve for existing students
    if(issues.length){const info=previewRowLine(row,'error',issues.join(' • '));items.push(info);errors.push(info);continue;}
    if(!current){
      ops.push({kind:'add',row,club_id:clubId});items.push(previewRowLine(row,'add',clubId?'เพิ่มพร้อมชุมนุม':'เพิ่มโดยไม่กำหนดชุมนุม'));
      delta(clubId,1);
    }else{
      const updated=[row.prefix!==current.prefix,row.first_name!==current.first_name,row.last_name!==current.last_name,clubId!==current.club_id].some(Boolean);
      if(updated){
        ops.push({kind:'update',row,id:current.id,version:current.version,old_club_id:current.club_id,club_id:clubId});
        delta(current.club_id,-1);delta(clubId,1);
        items.push(previewRowLine(row,'update','แก้ไขชื่อ/คำนำหน้าหรือชุมนุม'));
      }else items.push(previewRowLine(row,'unchanged','ข้อมูลตรงกับฐานข้อมูลแล้ว'));
    }
  }
  if(mode==='sync'){
    const scope=allStudents.filter(s=>s.room_id===roomId && s.status==='active' && !s.archived && !seen.has(s.student_no));
    for(const s of scope){const row={line:0,student_no:s.student_no,prefix:s.prefix,first_name:s.first_name,last_name:s.last_name};
      items.push(previewRowLine(row,'archive','ไม่มีในไฟล์: นำออกจากรายการแบบ Soft Delete'));
      ops.push({kind:'archive',id:s.id,version:s.version,student_no:s.student_no,old_club_id:s.club_id});delta(s.club_id,-1);
    }
  }
  const over=[];
  for(const [clubId,d] of deltas) {
    if(d<=0)continue;
    const club=clubs.find(c=>c.id===clubId);
    if(!club)continue;
    const before=counts.get(clubId)||0,after=before+d;
    if(club.capacity!==null && after>Number(club.capacity))over.push({id:clubId,name:club.name,before,after,capacity:Number(club.capacity)});
  }
  const override=p.override_capacity===true, reason=cleanString(p.reason,200);
  if(over.length&&(!override || reason.length<5)){
    errors.push({line:0,student_no:'',student_name:'',action:'error',detail:`ชุมนุมเกินโควตา: ${over.map(c=>c.name).join(', ')}; ต้องติ๊กอนุญาตและกรอกเหตุผลอย่างน้อย 5 ตัวอักษร`,
      related_students:ops.filter(op=>['add','update'].includes(op.kind) && over.some(c=>c.id===op.club_id))
        .map(op=>({line:op.row.line,student_no:op.row.student_no,student_name:[op.row.prefix,op.row.first_name,op.row.last_name].filter(Boolean).join(' ')}))});
  }
  if(override&&reason.length<5)errors.push({line:0,action:'error',detail:'เหตุผลกรณีเพิ่มเกินโควตาต้องมีอย่างน้อย 5 ตัวอักษร'});
  if(mode==='sync' && reason.length<5)errors.push({line:0,action:'error',detail:'โหมดซิงก์ทั้งห้องต้องกรอกเหตุผลอย่างน้อย 5 ตัวอักษร'});
  const summary={add:items.filter(x=>x.action==='add').length,update:items.filter(x=>x.action==='update').length,
    unchanged:items.filter(x=>x.action==='unchanged').length,archive:items.filter(x=>x.action==='archive').length,errors:errors.length};
  const snapshot={room_id:roomId,mode,actor_id:user.id,reason,override,rows,ops,counts:[...counts].sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),
    clubData:clubs.map(c=>[c.id,c.name,c.capacity,c.active]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))};
  const preview_hash=await sha256(JSON.stringify(snapshot));
  return {room,mode,summary,items,errors,over,preview_hash,ops,override,reason,deltas};
}
async function importPreview(db,user,request){const p=await body(request);const plan=await importPlan(db,user,p);
  // Never send internal student UUIDs in the plan response; client sees only relevant preview.
  return {ok:!plan.errors.length,room:plan.room,mode:plan.mode,summary:plan.summary,items:plan.items,
    errors:plan.errors,over_capacity:plan.over,preview_hash:plan.preview_hash};
}
function checkGuard(db, predicate, bind=[]){return db.prepare(`INSERT INTO excel_import_guard(probe) SELECT CASE WHEN (${predicate}) THEN 1 ELSE 0 END`).bind(...bind);}
async function importCommit(db,user,request){
  const p=await body(request),plan=await importPlan(db,user,p);
  if(plan.errors.length)throw error('ข้อมูลไม่ผ่านการตรวจสอบ กรุณาดูรายการข้อผิดพลาดก่อนบันทึก',409,'IMPORT_INVALID');
  if(!constantEqual(String(p.preview_hash||''),plan.preview_hash))throw error('ข้อมูลหรือจำนวนสมาชิกเปลี่ยนจากตอนพรีวิว กรุณาตรวจสอบตัวอย่างใหม่',409,'STALE_PREVIEW');
  if(plan.mode==='sync' && p.confirm_sync!==plan.room.id)throw error('โหมดซิงก์ต้องยืนยันรหัสห้องให้ถูกต้อง',400,'CONFIRM_REQUIRED');
  if(plan.mode==='sync' && plan.summary.archive>0 && !p.acknowledge_archives)throw error('กรุณายืนยันการนำรายชื่อที่ไม่อยู่ในไฟล์ออกก่อน',400);
  const now=sqlNow(),runId=id(), statements=[];
  // Revalidate teacher permissions and room membership atomically at commit time.
  // Covers an admin revoking access while a preview is open in another browser.
  if(!isAdmin(user))statements.push(checkGuard(db,`EXISTS(
    SELECT 1 FROM users u JOIN teacher_rooms tr ON tr.user_id=u.id
    WHERE u.id=? AND u.role='teacher' AND u.active=1 AND u.can_import_excel=1
      AND (?='merge' OR u.can_sync_excel=1) AND tr.room_id=?)`,[user.id,plan.mode,plan.room.id]));
  const reason=plan.reason||'';
  for(const op of plan.ops){
    if(op.kind==='add'){
      const sId=id(),r=op.row;
      statements.push(db.prepare(`INSERT INTO students(id,student_no,prefix,first_name,last_name,room_id,club_id,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?)`).bind(sId,r.student_no,r.prefix,r.first_name,r.last_name,plan.room.id,op.club_id,now,now));
      if(op.club_id)statements.push(db.prepare('INSERT INTO membership_history(student_id,old_club_id,new_club_id,actor_id,reason,at) VALUES(?,?,?,?,?,?)')
        .bind(sId,null,op.club_id,user.id,'นำเข้า Excel',now));
      statements.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
        .bind(user.id,'import_create','student',sId,JSON.stringify({student_no:r.student_no,room_id:plan.room.id,run_id:runId}),now));
    }else if(op.kind==='update'){
      const r=op.row;
      statements.push(checkGuard(db,`EXISTS (SELECT 1 FROM students WHERE id=? AND version=? AND room_id=? AND status='active'
        AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=students.id))`,[op.id,op.version,plan.room.id]));
      statements.push(db.prepare('UPDATE students SET prefix=?,first_name=?,last_name=?,club_id=?,version=version+1,updated_at=? WHERE id=? AND version=?')
        .bind(r.prefix,r.first_name,r.last_name,op.club_id,now,op.id,op.version));
      if(op.old_club_id!==op.club_id)statements.push(db.prepare('INSERT INTO membership_history(student_id,old_club_id,new_club_id,actor_id,reason,at) VALUES(?,?,?,?,?,?)')
        .bind(op.id,op.old_club_id,op.club_id,user.id,reason||'นำเข้า Excel เปลี่ยนชุมนุม',now));
      statements.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
        .bind(user.id,'import_update','student',op.id,JSON.stringify({student_no:r.student_no,run_id:runId}),now));
    }else if(op.kind==='archive'){
      statements.push(checkGuard(db,`EXISTS (SELECT 1 FROM students WHERE id=? AND version=? AND room_id=? AND status='active'
        AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=students.id))`,[op.id,op.version,plan.room.id]));
      statements.push(db.prepare('UPDATE students SET version=version+1,updated_at=? WHERE id=? AND version=?').bind(now,op.id,op.version));
      statements.push(db.prepare('INSERT INTO student_archives(student_id,archived_at,archived_by,reason) VALUES(?,?,?,?)')
        .bind(op.id,now,user.id,`ซิงก์ Excel: ${reason}`));
      statements.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
        .bind(user.id,'import_archive','student',op.id,JSON.stringify({student_no:op.student_no,run_id:runId}),now));
    }
  }
  if(!plan.override)for(const [clubId,delta] of plan.deltas){if(delta<=0)continue;
    statements.push(checkGuard(db,`(SELECT capacity FROM clubs WHERE id=?) IS NULL OR
       (SELECT COUNT(*) FROM students s WHERE s.club_id=? AND s.status='active'
        AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)) <= (SELECT capacity FROM clubs WHERE id=?)`,
      [clubId,clubId,clubId]));
  }
  statements.push(db.prepare(`INSERT INTO excel_import_runs(id,actor_id,room_id,mode,preview_hash,added,updated,archived,unchanged,override_capacity,reason,created_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(runId,user.id,plan.room.id,plan.mode,plan.preview_hash,plan.summary.add,plan.summary.update,plan.summary.archive,plan.summary.unchanged,plan.override?1:0,reason,now));
  statements.push(db.prepare('DELETE FROM excel_import_guard'));
  try{await db.batch(statements);}catch(e){
    if(/CHECK constraint failed: (?:excel_import_guard|probe)/i.test(String(e)))throw error('ข้อมูลมีผู้แก้ไขระหว่างนำเข้าหรือจำนวนสมาชิกเกินโควตา กรุณาพรีวิวใหม่',409,'STALE_OR_FULL');
    if(/UNIQUE constraint failed: students.student_no/i.test(String(e)))throw error('มีเลขประจำตัวซ้ำในฐานข้อมูล กรุณาพรีวิวใหม่',409,'DUPLICATE');
    throw e;
  }
  return {ok:true,run_id:runId,room:plan.room,summary:plan.summary,at:now};
}
async function importHistory(db,user){
  if(!canImportExcel(user))throw error('บัญชีนี้ไม่ได้รับสิทธิ์นำเข้า Excel',403,'IMPORT_PERMISSION');
  const where=isAdmin(user)?'1=1':'i.actor_id=?';
  const result=await db.prepare(`SELECT i.id,i.room_id,i.mode,i.added,i.updated,i.archived,i.unchanged,i.reason,i.created_at,
    u.display_name AS actor FROM excel_import_runs i JOIN users u ON u.id=i.actor_id
    WHERE ${where} ORDER BY i.created_at DESC LIMIT 30`).bind(...(isAdmin(user)?[]:[user.id])).all();
  return {items:result.results};
}


// Club enrollment import: student records already exist; this module changes ONLY club membership.
// A preview is not a lock. On commit the plan is recomputed, then transactional guards protect
// student versions, teacher grants, club capacity and concurrent membership changes.
function parseClubRows(raw) {
  if(!Array.isArray(raw)||raw.length<1||raw.length>120)throw error('ไฟล์สมาชิกชุมนุมต้องมี 1–120 คนต่อครั้ง');
  return raw.map((r,index)=>{
    if(!r||Array.isArray(r)||typeof r!=='object')throw error(`แถว ${index+2} ไม่ถูกต้อง`);
    const student_no=cleanString(r.student_no,30),student_name=cleanString(r.student_name,180);
    const line=r.source_line===undefined?index+2:Number(r.source_line);
    if(!Number.isInteger(line)||line<2||line>2000)throw error('หมายเลขแถว Excel ไม่ถูกต้อง');
    return {line,student_no,student_name};
  });
}
const normStudentName=s=>cleanString(s,200).normalize('NFKC').replace(/\s+/g,'').toLocaleLowerCase('th');
async function clubImportPlan(db,user,p) {
  if(!canClubImport(user))throw error('บัญชีนี้ไม่ได้รับสิทธิ์นำเข้าสมาชิกชุมนุม',403,'CLUB_IMPORT_PERMISSION');
  const clubId=required(p.club_id,'ชุมนุม',80),mode=cleanString(p.mode,10);
  if(!['merge','sync'].includes(mode))throw error('รูปแบบนำเข้าชุมนุมไม่ถูกต้อง');
  if(mode==='sync'&&!canClubSync(user))throw error('ยังไม่ได้รับสิทธิ์ซิงก์สมาชิกชุมนุม',403,'CLUB_SYNC_PERMISSION');
  if(!isAdmin(user)&&p.override_capacity===true)throw error('เพิ่มเกินโควตาได้เฉพาะ Admin',403,'FORBIDDEN');
  if(!await visibleClub(db,user,clubId))throw error('นำเข้าได้เฉพาะชุมนุมที่ได้รับมอบหมาย',403,'CLUB_SCOPE');
  const club=await db.prepare('SELECT * FROM clubs WHERE id=? AND active=1').bind(clubId).first();
  if(!club)throw error('ไม่พบชุมนุมที่เปิดใช้งาน');
  const rows=parseClubRows(p.rows);
  const [q,allMembers]=await Promise.all([
    db.prepare(`SELECT s.id,s.student_no,s.prefix,s.first_name,s.last_name,s.room_id,s.club_id,s.status,s.version,r.year AS room_year,
        a.student_id AS archived,c.name AS old_club_name
      FROM students s JOIN rooms r ON r.id=s.room_id LEFT JOIN student_archives a ON a.student_id=s.id
      LEFT JOIN clubs c ON c.id=s.club_id WHERE s.student_no IN (${rows.map(()=>'?').join(',')})`)
      .bind(...rows.map(x=>x.student_no)).all(),
    db.prepare(`SELECT s.id,s.student_no,s.prefix,s.first_name,s.last_name,s.room_id,s.club_id,s.version
      FROM students s WHERE s.club_id=? AND s.status='active' AND NOT EXISTS
      (SELECT 1 FROM student_archives a WHERE a.student_id=s.id) ORDER BY s.student_no`).bind(clubId).all()
  ]);
  const byNo=new Map(q.results.map(s=>[s.student_no,s])),members=allMembers.results;
  const seen=new Map(),items=[],errors=[],ops=[];
  for(const row of rows) {
    const s=byNo.get(row.student_no),issues=[];
    if(!row.student_no)issues.push('ไม่มีเลขประจำตัวนักเรียน');
    if(row.student_no&&seen.has(row.student_no))issues.push(`เลขประจำตัวซ้ำในไฟล์ (ครั้งแรกแถว ${seen.get(row.student_no)})`);
    else if(row.student_no)seen.set(row.student_no,row.line);
    if(!s)issues.push('ไม่พบเลขประจำตัวในทะเบียนนักเรียน ต้องเพิ่มนักเรียนจากเมนูนักเรียนก่อน');
    if(s&&(s.archived||s.status!=='active'))issues.push('นักเรียนถูกนำออกหรือไม่อยู่ในสถานะใช้งาน');
    if(s&&s.room_year!==club.year)issues.push('นักเรียนและชุมนุมอยู่คนละปีการศึกษา');
    const full=s?`${s.prefix} ${s.first_name} ${s.last_name}`.trim():row.student_name;
    if(s&&row.student_name&&normStudentName(row.student_name)!==normStudentName(full))issues.push(`ชื่อในไฟล์ไม่ตรงกับทะเบียน: ${full}`);
    const item={line:row.line,student_no:row.student_no,student_name:full||'—'};
    if(issues.length){const info={...item,action:'error',detail:issues.join(' • ')};items.push(info);errors.push(info);continue;}
    if(s.club_id===clubId){items.push({...item,action:'unchanged',detail:'เป็นสมาชิกชุมนุมนี้อยู่แล้ว'});continue;}
    const kind=s.club_id?'move':'add';
    ops.push({kind,id:s.id,version:s.version,student_no:s.student_no,old_club_id:s.club_id,student_name:full});
    items.push({...item,action:kind,detail:s.club_id?`ย้ายจาก ${s.old_club_name||'ชุมนุมเดิม'}`:'ยังไม่มีชุมนุม'});
  }
  if(mode==='sync')for(const s of members){
    if(seen.has(s.student_no))continue;
    const full=`${s.prefix} ${s.first_name} ${s.last_name}`.trim();
    items.push({line:0,student_no:s.student_no,student_name:full,action:'remove',detail:'ไม่มีในไฟล์ — ถอนจากชุมนุมเท่านั้น (ไม่ลบนักเรียน)'});
    ops.push({kind:'remove',id:s.id,version:s.version,student_no:s.student_no,old_club_id:clubId});
  }
  const adds=ops.filter(x=>['add','move'].includes(x.kind)).length;
  const removals=ops.filter(x=>x.kind==='remove').length;
  const current=members.length,next=current+adds-removals;
  const override=p.override_capacity===true,reason=cleanString(p.reason,200);
  if(override && reason.length<5)errors.push({line:0,action:'error',detail:'กรุณากรอกเหตุผลอนุญาตเกินโควตาอย่างน้อย 5 ตัวอักษร'});
  if(mode==='sync'&&reason.length<5)errors.push({line:0,action:'error',detail:'ซิงก์สมาชิกชุมนุมต้องระบุเหตุผลอย่างน้อย 5 ตัวอักษร'});
  if(club.capacity!==null && next>Number(club.capacity) && next>current && !override)
    errors.push({line:0,action:'error',detail:`ชุมนุมเต็ม: ปัจจุบัน ${current} คน หลังนำเข้า ${next} คน / โควตา ${club.capacity} คน`,related_students:items.filter(x=>['add','move'].includes(x.action))});
  const summary={add:items.filter(x=>x.action==='add').length,move:items.filter(x=>x.action==='move').length,
    remove:items.filter(x=>x.action==='remove').length,unchanged:items.filter(x=>x.action==='unchanged').length,errors:errors.length};
  const snapshot={club_id:clubId,actor_id:user.id,mode,rows,ops,club:[club.active,club.capacity,club.year],
    members:members.map(s=>[s.id,s.version]).sort((a,b)=>a[0].localeCompare(b[0])),override,reason};
  return {club,mode,items,ops,errors,summary,override,reason,members:members.map(s=>({id:s.id,version:s.version})),preview_hash:await sha256(JSON.stringify(snapshot))};
}
async function clubImportPreview(db,user,request){const plan=await clubImportPlan(db,user,await body(request));
  return {ok:!plan.errors.length,club:{id:plan.club.id,name:plan.club.name,capacity:plan.club.capacity},mode:plan.mode,
    items:plan.items,errors:plan.errors,summary:plan.summary,preview_hash:plan.preview_hash};
}
async function clubImportCommit(db,user,request) {
  const p=await body(request),plan=await clubImportPlan(db,user,p);
  if(plan.errors.length)throw error('พบข้อผิดพลาดในไฟล์ กรุณาพรีวิวและแก้ไขใหม่',409,'VALIDATION');
  if(!/^[a-f0-9]{64}$/.test(String(p.preview_hash||''))||p.preview_hash!==plan.preview_hash)
    throw error('ข้อมูลเปลี่ยนหลังพรีวิว กรุณาตรวจสอบข้อมูลใหม่',409,'STALE');
  if(plan.mode==='sync' && (p.confirm_club!==plan.club.name||p.acknowledge_removals!==true))
    throw error('ต้องยืนยันชื่อชุมนุมและการถอนสมาชิกก่อนซิงก์');
  const now=sqlNow(),runId=id(),stmts=[];
  // The guard prevents permissions granted at preview from being used after revocation.
  stmts.push(checkGuard(db,isAdmin(user)?
    `EXISTS(SELECT 1 FROM clubs WHERE id=? AND active=1)`:
    `EXISTS(SELECT 1 FROM users u JOIN teacher_clubs tc ON tc.user_id=u.id WHERE u.id=? AND tc.club_id=?
        AND u.active=1 AND u.can_import_club_excel=1 AND (?='merge' OR u.can_sync_club_excel=1))`,
    isAdmin(user)?[plan.club.id]:[user.id,plan.club.id,plan.mode]));
  // Use the previewed snapshot for these guards, never a fresh count read which
  // could permit an unreviewed concurrent membership addition.
  for(const m of plan.members)stmts.push(checkGuard(db,`EXISTS(SELECT 1 FROM students WHERE id=? AND version=? AND club_id=?)`,[m.id,m.version,plan.club.id]));
  stmts.push(checkGuard(db,`(SELECT COUNT(*) FROM students s WHERE s.club_id=? AND s.status='active' AND NOT EXISTS
        (SELECT 1 FROM student_archives a WHERE a.student_id=s.id))=?`,[plan.club.id,plan.members.length]));
  for(const op of plan.ops) {
    const newId=op.kind==='remove'?null:plan.club.id;
    stmts.push(checkGuard(db,`EXISTS(SELECT 1 FROM students s JOIN rooms r ON r.id=s.room_id WHERE s.id=? AND s.version=? AND s.status='active' AND r.year=?
       AND s.club_id IS ? AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id))`,
      [op.id,op.version,plan.club.year,op.old_club_id]));
    stmts.push(db.prepare('UPDATE students SET club_id=?,version=version+1,updated_at=? WHERE id=? AND version=?')
      .bind(newId,now,op.id,op.version));
    stmts.push(db.prepare('INSERT INTO membership_history(student_id,old_club_id,new_club_id,actor_id,reason,at) VALUES(?,?,?,?,?,?)')
      .bind(op.id,op.old_club_id,newId,user.id,plan.reason||'นำเข้าชุมนุม Excel',now));
    stmts.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
      .bind(user.id,'club_import_'+op.kind,'student',op.id,JSON.stringify({student_no:op.student_no,from:op.old_club_id,to:newId,run_id:runId}),now));
  }
  if(!plan.override && (plan.summary.add+plan.summary.move)>0)stmts.push(checkGuard(db,`(SELECT capacity FROM clubs WHERE id=?) IS NULL OR
    (SELECT COUNT(*) FROM students s WHERE s.club_id=? AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id))
      <= (SELECT capacity FROM clubs WHERE id=?)`,[plan.club.id,plan.club.id,plan.club.id]));
  stmts.push(db.prepare(`INSERT INTO club_import_runs(id,actor_id,club_id,mode,preview_hash,added,moved,removed,unchanged,reason,override_capacity,created_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(runId,user.id,plan.club.id,plan.mode,plan.preview_hash,
       plan.summary.add,plan.summary.move,plan.summary.remove,plan.summary.unchanged,plan.reason,plan.override?1:0,now));
  stmts.push(db.prepare('DELETE FROM excel_import_guard'));
  try{await db.batch(stmts);}catch(e){
    if(/CHECK constraint failed/i.test(String(e)))throw error('มีการเปลี่ยนแปลงสมาชิก/สิทธิ์/โควตาระหว่างนำเข้า กรุณาพรีวิวใหม่',409,'STALE');
    throw e;
  }
  return {ok:true,run_id:runId,summary:plan.summary,at:now};
}
async function clubImportHistory(db,user) {
  if(!canClubImport(user))throw error('ไม่มีสิทธิ์ดูประวัติการนำเข้าสมาชิกชุมนุม',403);
  const sql=isAdmin(user)?'1=1':`i.actor_id=?`;
  const rows=await db.prepare(`SELECT i.*,c.name AS club_name,u.display_name AS actor FROM club_import_runs i
      JOIN clubs c ON i.club_id=c.id JOIN users u ON i.actor_id=u.id WHERE ${sql} ORDER BY i.created_at DESC LIMIT 30`)
      .bind(...(isAdmin(user)?[]:[user.id])).all();
  return {items:rows.results};
}
async function exportClubMembers(db,user,url) {
  const clubId=required(url.searchParams.get('club_id'),'ชุมนุม',80);
  if(!await visibleClub(db,user,clubId))throw error('ไม่มีสิทธิ์ดูทะเบียนชุมนุมนี้',403);
  const club=await db.prepare('SELECT name FROM clubs WHERE id=?').bind(clubId).first();
  if(!club)throw error('ไม่พบชุมนุม',404);
  const rows=await db.prepare(`SELECT s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,r.grade,r.room_no FROM students s
    JOIN rooms r ON r.id=s.room_id WHERE s.club_id=? AND s.status='active'
      AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)
      ORDER BY r.grade,r.room_no,CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no`).bind(clubId).all();
  const safe=v=>{const s=String(v??'');return /^[\s]*[=+\-@\t\r]/.test(s)?`'${s}`:s;};
  const csv=v=>`"${safe(v).replaceAll('"','""')}"`;
  const records=[['เลขที่','เลขประจำตัวนักเรียน','คำนำหน้า','ชื่อ','นามสกุล','ชั้น','ห้อง','ชุมนุม'].map(csv).join(',')];
  for(const s of rows.results)records.push([s.roll_no,s.student_no,s.prefix,s.first_name,s.last_name,s.grade,s.room_no,club.name].map(csv).join(','));
  return new Response('\uFEFF'+records.join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8',
    'Content-Disposition':'attachment; filename="schoolhub-club-members.csv"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

// v1.8: classroom and club attendance are separate from existing community-service attendance.
// Each mark is checked for teacher scope and current membership inside the D1 transaction.
async function activityTarget(db,user,kind,targetId){
 if(!['room','club'].includes(kind))throw error('ประเภทการเช็กชื่อไม่ถูกต้อง');
 const target=await db.prepare(kind==='room'
  ?'SELECT id,year,grade,room_no FROM rooms WHERE id=?'
  :'SELECT id,year,name,active FROM clubs WHERE id=?').bind(targetId).first();
 if(!target||(kind==='club'&&!target.active))throw error('ไม่พบห้องหรือชุมนุม',404);
 if(!(kind==='room'?await visibleRoom(db,user,targetId):await visibleClub(db,user,targetId)))
    throw error('ไม่มีสิทธิ์เช็กชื่อรายการนี้',403,'FORBIDDEN');
 return target;
}
const activitySessionId=(kind,id,date)=>kind+':'+id+'@'+date;
const attendanceCounts=items=>{const counts={มา:0,สาย:0,ลา:0,ขาด:0,'ยังไม่ระบุ':0};for(const r of items)counts[r.status||'ยังไม่ระบุ']++;return counts;};
async function activityRoster(db,user,url){
 const kind=required(url.searchParams.get('kind'),'ประเภทการเช็กชื่อ',20);
 const targetId=required(url.searchParams.get('id'),'ห้องเรียนหรือชุมนุม',80);
 const date=dateOnly(url.searchParams.get('date')); const target=await activityTarget(db,user,kind,targetId);
 const sessionId=activitySessionId(kind,targetId,date),session=await db.prepare('SELECT term,created_at FROM activity_sessions WHERE id=?').bind(sessionId).first();
 const filter=kind==='room'?'s.room_id=?':'s.club_id=?';
 const query=`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,s.version AS student_version,
      r.grade,r.room_no,a.status,COALESCE(a.version,0) AS attendance_version,a.marked_at,u.display_name AS marked_by
      FROM students s JOIN rooms r ON r.id=s.room_id
      LEFT JOIN activity_attendance a ON a.session_id=? AND a.student_id=s.id
      LEFT JOIN users u ON u.id=a.marked_by
      WHERE ${filter} AND r.year=? AND s.status='active'
      AND NOT EXISTS(SELECT 1 FROM student_archives ar WHERE ar.student_id=s.id)
      ORDER BY r.grade,r.room_no,CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no`;
 const rows=await db.prepare(query).bind(sessionId,targetId,target.year).all();
 return {kind,target,date,term:session?.term||null,counts:attendanceCounts(rows.results),items:rows.results};
}
async function activityDates(db,user,url){
 const kind=required(url.searchParams.get('kind'),'ประเภท',20),targetId=required(url.searchParams.get('id'),'ห้องหรือชุมนุม',80);
 await activityTarget(db,user,kind,targetId);
 const rows=await db.prepare(`SELECT a.activity_date AS date,a.term,COUNT(b.student_id) AS marked
      FROM activity_sessions a LEFT JOIN activity_attendance b ON b.session_id=a.id AND b.status IS NOT NULL
      WHERE a.kind=? AND a.target_id=? GROUP BY a.id ORDER BY a.activity_date DESC LIMIT 100`).bind(kind,targetId).all();
 return {items:rows.results};
}
async function activityMark(db,user,request){
 const p=await body(request),kind=required(p.kind,'ประเภท',20),targetId=required(p.id,'ห้องหรือชุมนุม',80),date=dateOnly(p.date);
 const target=await activityTarget(db,user,kind,targetId),term=Number(p.term);
 if(![1,2].includes(term))throw error('เลือกภาคเรียน 1 หรือ 2');
 const studentId=required(p.student_id,'นักเรียน',80),status=p.status===null||p.status===''?null:cleanString(p.status,12);
 if(status!==null&&!['มา','สาย','ลา','ขาด'].includes(status))throw error('สถานะไม่ถูกต้อง');
 const v=Number(p.version);if(!Number.isInteger(v)||v<0)throw error('เวอร์ชันข้อมูลไม่ถูกต้อง');
 const sid=activitySessionId(kind,targetId,date),now=sqlNow(),scope=kind==='room'?'room_id':'club_id';
 const old=await db.prepare('SELECT status,version FROM activity_attendance WHERE session_id=? AND student_id=?').bind(sid,studentId).first();
 if((old?.version||0)!==v)throw error('มีการแก้ไขพร้อมกัน กรุณาโหลดใหม่',409,'STALE');
 const statements=[
    db.prepare(`INSERT OR IGNORE INTO activity_sessions(id,kind,target_id,activity_date,term,created_by,created_at) VALUES(?,?,?,?,?,?,?)`)
      .bind(sid,kind,targetId,date,term,user.id,now),
    checkGuard(db,`EXISTS(SELECT 1 FROM students s JOIN rooms r ON r.id=s.room_id WHERE s.id=? AND s.${scope}=? AND r.year=?
       AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id))`,[studentId,targetId,target.year]),
    checkGuard(db,`EXISTS(SELECT 1 FROM activity_sessions WHERE id=? AND term=? AND kind=? AND target_id=?)`,[sid,term,kind,targetId]),
    checkGuard(db,`COALESCE((SELECT version FROM activity_attendance WHERE session_id=? AND student_id=?),0)=?`,[sid,studentId,v])
 ];
 if(!isAdmin(user))statements.push(checkGuard(db,kind==='room'
  ?`EXISTS(SELECT 1 FROM teacher_rooms x JOIN users u ON u.id=x.user_id WHERE x.user_id=? AND x.room_id=? AND u.active=1)`
  :`EXISTS(SELECT 1 FROM teacher_clubs x JOIN users u ON u.id=x.user_id WHERE x.user_id=? AND x.club_id=? AND u.active=1)`,[user.id,targetId]));
 statements.push(db.prepare(`INSERT INTO activity_attendance(session_id,student_id,status,version,marked_by,marked_at)
   VALUES(?,?,?,1,?,?) ON CONFLICT(session_id,student_id) DO UPDATE SET status=excluded.status,
    version=activity_attendance.version+1,marked_by=excluded.marked_by,marked_at=excluded.marked_at`).bind(sid,studentId,status,user.id,now));
 statements.push(db.prepare(`INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)`)
   .bind(user.id,kind+'_attendance_mark','activity_attendance',sid+':'+studentId,
   JSON.stringify({kind,target_id:targetId,date,term,student_id:studentId,old_status:old?.status||null,status}),now));
 statements.push(db.prepare('DELETE FROM excel_import_guard'));
 try{await db.batch(statements);}catch(e){if(/CHECK constraint failed/i.test(String(e)))throw error('ข้อมูลหรือสิทธิ์เปลี่ยนไปแล้ว กรุณาโหลดใหม่',409,'STALE');throw e;}
 return {ok:true,version:v+1,status,marked_at:now};
}
// Community service attendance is independent from club membership/club attendance.
// The default unmarked state is NULL; only มา and สาย count as attendance.
function dateOnly(value) {
  const s=cleanString(value,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s+'T00:00:00Z'))||
      new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw error('วันที่กิจกรรมไม่ถูกต้อง ใช้รูปแบบ YYYY-MM-DD');
  return s;
}
async function communityRoom(db,user,roomId) {
  const room=await db.prepare('SELECT id,year,grade,room_no FROM rooms WHERE id=?').bind(roomId).first();
  if(!room)throw error('ไม่พบห้องเรียน',404);
  if(!await visibleRoom(db,user,roomId))throw error('เช็กชื่อได้เฉพาะห้องที่ได้รับมอบหมาย',403,'ROOM_SCOPE');
  return room;
}
async function communityAttendance(db,user,url) {
  const roomId=required(url.searchParams.get('room_id'),'ห้องเรียน',80),date=dateOnly(url.searchParams.get('date'));
  const room=await communityRoom(db,user,roomId),sessionId=roomId+'@'+date;
  const session=await db.prepare('SELECT id,term,created_at FROM community_sessions WHERE id=?').bind(sessionId).first();
  const rows=await db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,s.version AS student_version,
    a.status,COALESCE(a.version,0) AS attendance_version,a.marked_at,u.display_name AS marked_by
      FROM students s LEFT JOIN community_attendance a ON a.session_id=? AND a.student_id=s.id
      LEFT JOIN users u ON u.id=a.marked_by WHERE s.room_id=? AND s.status='active'
      AND NOT EXISTS(SELECT 1 FROM student_archives ar WHERE ar.student_id=s.id)
      ORDER BY CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no`).bind(sessionId,roomId).all();
  const counts={มา:0,สาย:0,ลา:0,ขาด:0,ยังไม่ระบุ:0};
  for(const x of rows.results)counts[x.status||'ยังไม่ระบุ']++;
  return {room,date,term:session?.term||null,session_created_at:session?.created_at||null,counts,items:rows.results};
}
async function communityDates(db,user,url) {
  const roomId=required(url.searchParams.get('room_id'),'ห้องเรียน',80);
  await communityRoom(db,user,roomId);
  const dates=await db.prepare(`SELECT cs.activity_date AS date,cs.term,COUNT(a.student_id) AS marked
    FROM community_sessions cs LEFT JOIN community_attendance a ON a.session_id=cs.id AND a.status IS NOT NULL
    WHERE cs.room_id=? GROUP BY cs.id ORDER BY cs.activity_date DESC LIMIT 100`).bind(roomId).all();
  return {items:dates.results};
}
async function communityMark(db,user,request) {
  const p=await body(request),roomId=required(p.room_id,'ห้องเรียน',80),date=dateOnly(p.date);
  const room=await communityRoom(db,user,roomId),term=Number(p.term);
  if(![1,2].includes(term))throw error('กรุณาเลือกภาคเรียน 1 หรือ 2');
  const studentId=required(p.student_id,'นักเรียน',80);
  const status=p.status===null||p.status===''?null:cleanString(p.status,12);
  if(status!==null&&!['มา','สาย','ลา','ขาด'].includes(status))throw error('สถานะเช็กชื่อไม่ถูกต้อง');
  const v=Number(p.version);
  if(!Number.isInteger(v)||v<0)throw error('เวอร์ชันเช็กชื่อไม่ถูกต้อง');
  const sessionId=roomId+'@'+date,now=sqlNow();
  const current=await db.prepare('SELECT status,version FROM community_attendance WHERE session_id=? AND student_id=?').bind(sessionId,studentId).first();
  if((current?.version||0)!==v)throw error('ครูอีกคนแก้ไขสถานะแล้ว กรุณาโหลดข้อมูลใหม่',409,'STALE');
  const statements=[
    db.prepare(`INSERT OR IGNORE INTO community_sessions(id,room_id,activity_date,term,created_by,created_at) VALUES(?,?,?,?,?,?)`)
      .bind(sessionId,roomId,date,term,user.id,now),
    checkGuard(db,`EXISTS(SELECT 1 FROM students s JOIN rooms r ON r.id=s.room_id WHERE s.id=? AND s.room_id=? AND r.year=?
      AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id))`,[studentId,roomId,room.year]),
    checkGuard(db,`EXISTS(SELECT 1 FROM community_sessions WHERE id=? AND term=?)`,[sessionId,term]),
    checkGuard(db,`COALESCE((SELECT version FROM community_attendance WHERE session_id=? AND student_id=?),0)=?`,[sessionId,studentId,v]),
  ];
  if(!isAdmin(user))statements.push(checkGuard(db,`EXISTS(SELECT 1 FROM teacher_rooms tr JOIN users u ON u.id=tr.user_id
    WHERE tr.room_id=? AND tr.user_id=? AND u.active=1)`,[roomId,user.id]));
  statements.push(db.prepare(`INSERT INTO community_attendance(session_id,student_id,status,version,marked_by,marked_at)
    VALUES(?,?,?,1,?,?) ON CONFLICT(session_id,student_id) DO UPDATE SET
    status=excluded.status,version=community_attendance.version+1,marked_by=excluded.marked_by,marked_at=excluded.marked_at`)
    .bind(sessionId,studentId,status,user.id,now));
  statements.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
    .bind(user.id,'community_attendance_mark','community_attendance',sessionId+':'+studentId,
      JSON.stringify({room_id:roomId,date,term,student_id:studentId,old_status:current?.status||null,status}),now));
  statements.push(db.prepare('DELETE FROM excel_import_guard'));
  try{await db.batch(statements);}catch(e){
    if(/CHECK constraint failed/i.test(String(e)))throw error('ข้อมูลหรือสิทธิ์เปลี่ยนไปแล้ว กรุณาโหลดเช็กชื่อใหม่',409,'STALE');
    throw e;
  }
  return {ok:true,version:v+1,status,marked_at:now};
}
async function scoutRoom(db,user,roomId) {
  const room=await db.prepare('SELECT id,year,grade,room_no FROM rooms WHERE id=?').bind(roomId).first();
  if(!room)throw error('ไม่พบห้องเรียน',404);
  if(room.grade>3)throw error('ลูกเสือสำหรับ ม.1–3 เท่านั้น',403,'SCOUT_GRADE');
  if(!await visibleRoom(db,user,roomId))throw error('เช็กชื่อได้เฉพาะห้องที่ได้รับมอบหมาย',403,'ROOM_SCOPE');
  return room;
}
async function scoutAttendance(db,user,url) {
  const roomId=required(url.searchParams.get('room_id'),'ห้องเรียน',80),date=dateOnly(url.searchParams.get('date'));
  const room=await scoutRoom(db,user,roomId),sessionId=roomId+'@'+date;
  const session=await db.prepare('SELECT id,term,created_at FROM scout_sessions WHERE id=?').bind(sessionId).first();
  const rows=await db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,s.version AS student_version,
    a.status,COALESCE(a.version,0) AS attendance_version,a.marked_at,u.display_name AS marked_by
      FROM students s LEFT JOIN scout_attendance a ON a.session_id=? AND a.student_id=s.id
      LEFT JOIN users u ON u.id=a.marked_by WHERE s.room_id=? AND s.status='active'
      AND NOT EXISTS(SELECT 1 FROM student_archives ar WHERE ar.student_id=s.id)
      ORDER BY CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no`).bind(sessionId,roomId).all();
  const counts={มา:0,สาย:0,ลา:0,ขาด:0,ยังไม่ระบุ:0};
  for(const x of rows.results)counts[x.status||'ยังไม่ระบุ']++;
  return {room,date,term:session?.term||null,session_created_at:session?.created_at||null,counts,items:rows.results};
}
async function scoutDates(db,user,url) {
  const roomId=required(url.searchParams.get('room_id'),'ห้องเรียน',80);
  await scoutRoom(db,user,roomId);
  const dates=await db.prepare(`SELECT cs.activity_date AS date,cs.term,COUNT(a.student_id) AS marked
    FROM scout_sessions cs LEFT JOIN scout_attendance a ON a.session_id=cs.id AND a.status IS NOT NULL
    WHERE cs.room_id=? GROUP BY cs.id ORDER BY cs.activity_date DESC LIMIT 100`).bind(roomId).all();
  return {items:dates.results};
}
async function scoutMark(db,user,request) {
  const p=await body(request),roomId=required(p.room_id,'ห้องเรียน',80),date=dateOnly(p.date);
  const room=await scoutRoom(db,user,roomId),term=Number(p.term);
  if(![1,2].includes(term))throw error('กรุณาเลือกภาคเรียน 1 หรือ 2');
  const studentId=required(p.student_id,'นักเรียน',80);
  const status=p.status===null||p.status===''?null:cleanString(p.status,12);
  if(status!==null&&!['มา','สาย','ลา','ขาด'].includes(status))throw error('สถานะเช็กชื่อไม่ถูกต้อง');
  const v=Number(p.version);
  if(!Number.isInteger(v)||v<0)throw error('เวอร์ชันเช็กชื่อไม่ถูกต้อง');
  const sessionId=roomId+'@'+date,now=sqlNow();
  const current=await db.prepare('SELECT status,version FROM scout_attendance WHERE session_id=? AND student_id=?').bind(sessionId,studentId).first();
  if((current?.version||0)!==v)throw error('ครูอีกคนแก้ไขสถานะแล้ว กรุณาโหลดข้อมูลใหม่',409,'STALE');
  const statements=[
    db.prepare(`INSERT OR IGNORE INTO scout_sessions(id,room_id,activity_date,term,created_by,created_at) VALUES(?,?,?,?,?,?)`)
      .bind(sessionId,roomId,date,term,user.id,now),
    checkGuard(db,`EXISTS(SELECT 1 FROM students s JOIN rooms r ON r.id=s.room_id WHERE s.id=? AND s.room_id=? AND r.year=?
      AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id))`,[studentId,roomId,room.year]),
    checkGuard(db,`EXISTS(SELECT 1 FROM scout_sessions WHERE id=? AND term=?)`,[sessionId,term]),
    checkGuard(db,`COALESCE((SELECT version FROM scout_attendance WHERE session_id=? AND student_id=?),0)=?`,[sessionId,studentId,v]),
  ];
  if(!isAdmin(user))statements.push(checkGuard(db,`EXISTS(SELECT 1 FROM teacher_rooms tr JOIN users u ON u.id=tr.user_id
    WHERE tr.room_id=? AND tr.user_id=? AND u.active=1)`,[roomId,user.id]));
  statements.push(db.prepare(`INSERT INTO scout_attendance(session_id,student_id,status,version,marked_by,marked_at)
    VALUES(?,?,?,1,?,?) ON CONFLICT(session_id,student_id) DO UPDATE SET
    status=excluded.status,version=scout_attendance.version+1,marked_by=excluded.marked_by,marked_at=excluded.marked_at`)
    .bind(sessionId,studentId,status,user.id,now));
  statements.push(db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)')
    .bind(user.id,'scout_attendance_mark','scout_attendance',sessionId+':'+studentId,
      JSON.stringify({room_id:roomId,date,term,student_id:studentId,old_status:current?.status||null,status}),now));
  statements.push(db.prepare('DELETE FROM excel_import_guard'));
  try{await db.batch(statements);}catch(e){
    if(/CHECK constraint failed/i.test(String(e)))throw error('ข้อมูลหรือสิทธิ์เปลี่ยนไปแล้ว กรุณาโหลดเช็กชื่อใหม่',409,'STALE');
    throw e;
  }
  return {ok:true,version:v+1,status,marked_at:now};
}

// v1.9 central calendar and activity books. All derived results are read-only;
// automatic holiday attendance is derived, not a fabricated teacher mark.
const bookKinds=['club','community','scout'];
const autoKinds=['holiday','exam','closed'];
function schoolPeriod(p){const year=Number(p.year),term=Number(p.term);if(!Number.isInteger(year)||year<2500||year>2700||![1,2].includes(term))throw error('ปีการศึกษาหรือภาคเรียนไม่ถูกต้อง');return {year,term};}
const bangkokToday=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
function validateWeeks(input){
 if(!Array.isArray(input)||input.length!==20)throw error('ต้องกำหนด 20 สัปดาห์');
 const result=input.map((w,i)=>{if(!w||!['regular',...autoKinds].includes(w.type))throw error('ประเภทสัปดาห์ไม่ถูกต้อง');return {week:i+1,date:dateOnly(w.date),type:w.type,note:cleanString(w.note,120)};});
 for(let i=1;i<20;i++)if(result[i].date<=result[i-1].date)throw error('วันที่ต้องเรียงจากน้อยไปมาก และไม่ซ้ำ');
 return result;
}
async function calendarGet(db,year,term){const row=await db.prepare('SELECT weeks,version FROM school_calendar WHERE year=? AND term=?').bind(year,term).first();return {year,term,weeks:row?JSON.parse(row.weeks):[],version:row?.version||0};}
async function calendarSave(db,user,request){access(user,'admin','super_admin');const p=await body(request),{year,term}=schoolPeriod(p),weeks=validateWeeks(p.weeks),v=Number(p.version);if(!Number.isInteger(v)||v<0)throw error('เวอร์ชันไม่ถูกต้อง');
 const other=await calendarGet(db,year,term===1?2:1);if(other.weeks.some(w=>weeks.some(n=>n.date===w.date)))throw error('วันกิจกรรมซ้ำกับอีกภาคเรียน');
 const now=sqlNow();const statements=[checkGuard(db,'COALESCE((SELECT version FROM school_calendar WHERE year=? AND term=?),0)=?',[year,term,v]),checkGuard(db,'COALESCE((SELECT version FROM school_calendar WHERE year=? AND term=?),0)=?',[year,term===1?2:1,other.version]),db.prepare(`INSERT INTO school_calendar(year,term,weeks,version,updated_by,updated_at) VALUES(?,?,?,1,?,?) ON CONFLICT(year,term) DO UPDATE SET weeks=excluded.weeks,version=school_calendar.version+1,updated_by=excluded.updated_by,updated_at=excluded.updated_at`).bind(year,term,JSON.stringify(weeks),user.id,now),db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)').bind(user.id,'calendar_save','school_calendar',year+':'+term,JSON.stringify({weeks}),now),db.prepare('DELETE FROM excel_import_guard')];
 try{await db.batch(statements);}catch(e){if(/CHECK constraint failed/i.test(String(e)))throw error('ปฏิทินถูกแก้ไขแล้ว กรุณาโหลดใหม่',409,'STALE');throw e;}return {ok:true,version:v+1};}
async function bookTarget(db,user,kind,id){if(!bookKinds.includes(kind))throw error('ประเภทกิจกรรมไม่ถูกต้อง');return kind==='club'?activityTarget(db,user,'club',id):kind==='scout'?scoutRoom(db,user,id):communityRoom(db,user,id);}
function bookDetails(p,kind,label){const d=p.details||{},military=isMilitaryClub(kind,label);const militaryYears=military?Object.fromEntries(Object.entries(d.militaryYears||{}).filter(([key,value])=>/^[a-zA-Z0-9_-]{1,80}$/.test(key)&&[1,2,3].includes(Number(value))).slice(0,2000).map(([key,value])=>[key,Number(value)])):{};return {militaryYears,activity:cleanString(d.activity,90),advisor1:cleanString(d.advisor1,80),advisor2:cleanString(d.advisor2,80),advisorSign:cleanString(d.advisorSign,80),activityHead:cleanString(d.activityHead,80),assessmentHead:cleanString(d.assessmentHead,80),deputyDirector:cleanString(d.deputyDirector??'นางสาวอภิญญา ยอดนิล',80),director:cleanString(d.director??'นายเกษม รัตนพรหม',80),place:cleanString(d.place,90),objectives:cleanString(d.objectives,300),grouping:military?'cohort':'all',cohortLabels:Array.from({length:6},(_,i)=>cleanString(d.cohortLabels?.[i],30)),schedule:Array.from({length:20},(_,i)=>({task:cleanString(d.schedule?.[i]?.task,180),note:cleanString(d.schedule?.[i]?.note,100)})),photoDate:cleanString(d.photoDate,35),photoActivity:cleanString(d.photoActivity,90),photoDetails:cleanString(d.photoDetails,240)};}
// Assessment notes are scoped to the existing activity book (kind, target, year, term).
export function normalizeAssessmentNotes(input){
 const out=Object.create(null);if(!input||typeof input!=='object'||Array.isArray(input))return out;
 for(const [key,value] of Object.entries(input)){
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(key)||['__proto__','constructor','prototype'].includes(key)||!value||typeof value!=='object')continue;
  const note=cleanString(value.note,100),otherFail=value.otherFail===true;
  if(note)out[key]={note,otherFail};
 }
 return out;
}
export function applyAssessmentNote(student,entry,kind){
 const automatic=student.result, note=entry?.note||'', otherFail=entry?.otherFail===true&&Boolean(note);
 const result=automatic==='ผ'&&otherFail?'มผ':automatic;
 const reason=[kind==='club'&&!student.club_id?'ยังไม่มีชุมนุม':automatic==='มผ'?'เวลาเรียนไม่ครบ 16/20 ครั้ง':automatic==='รอประเมิน'?'ข้อมูลเวลาเรียนยังไม่ครบ':otherFail?'ไม่ผ่านเกณฑ์อื่น': 'เวลาเรียนครบตามเกณฑ์'];
 if(otherFail&&automatic==='มผ')reason.push('ไม่ผ่านเกณฑ์อื่นด้วย');
 if(otherFail&&automatic==='รอประเมิน')reason.push('บันทึกไม่ผ่านเกณฑ์อื่น (รอสรุปผล)');
 return {...student,automatic_result:automatic,result,assessment_note:note,assessment_other_fail:otherFail,assessment_reason:reason.join(' • ')};
}
async function bookSave(db,user,request){const p=await body(request),kind=required(p.kind,'กิจกรรม',20),id=required(p.id,'กลุ่ม',80),{year,term}=schoolPeriod(p);const target=await bookTarget(db,user,kind,id);if(target.year!==year)throw error('ปีไม่ตรงกับกิจกรรม');const v=Number(p.version);if(!Number.isInteger(v)||v<0)throw error('เวอร์ชันไม่ถูกต้อง');const details=bookDetails(p,kind,target.name);
 const previous=await db.prepare('SELECT details FROM activity_books WHERE kind=? AND target_id=? AND year=? AND term=?').bind(kind,id,year,term).first();
 const oldNotes=normalizeAssessmentNotes(previous?JSON.parse(previous.details).assessmentNotes:null);
 // Older clients do not send this property: preserve previously recorded reasons.
 const submitted=p.details?.assessmentNotes;
 const notes=submitted===undefined?oldNotes:normalizeAssessmentNotes(submitted);
 const changed=[...new Set([...Object.keys(oldNotes),...Object.keys(notes)])].filter(key=>JSON.stringify(oldNotes[key])!==JSON.stringify(notes[key]));
 if(submitted!==undefined){
  if(!submitted||typeof submitted!=='object'||Array.isArray(submitted))throw error('หมายเหตุไม่ถูกต้อง');
  if(Object.values(submitted).some(n=>n?.otherFail===true&&!cleanString(n.note,100)))throw error('กรุณาระบุเหตุผลที่ไม่ผ่านเกณฑ์อื่น');
  if(changed.length){
   const filter=kind==='club'?'s.club_id=?':'s.room_id=?';
   const roster=(await db.prepare(`SELECT s.id FROM students s JOIN rooms r ON r.id=s.room_id WHERE ${filter} AND r.year=? AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id)`).bind(id,year).all()).results;
   const allowed=new Set(roster.map(r=>r.id));
   if(changed.some(key=>!allowed.has(key)))throw error('รายชื่อนักเรียนเปลี่ยนแล้ว กรุณาโหลดใหม่',409,'STALE');
  }
 }
 details.assessmentNotes=notes;
 const now=sqlNow(),stmts=[checkGuard(db,'COALESCE((SELECT version FROM activity_books WHERE kind=? AND target_id=? AND year=? AND term=?),0)=?',[kind,id,year,term,v])];
 if(!isAdmin(user))stmts.push(checkGuard(db,kind==='club'?'EXISTS(SELECT 1 FROM teacher_clubs x JOIN users u ON u.id=x.user_id WHERE x.user_id=? AND x.club_id=? AND u.active=1)':'EXISTS(SELECT 1 FROM teacher_rooms x JOIN users u ON u.id=x.user_id WHERE x.user_id=? AND x.room_id=? AND u.active=1)',[user.id,id]));
 stmts.push(db.prepare(`INSERT INTO activity_books(kind,target_id,year,term,details,version,updated_by,updated_at) VALUES(?,?,?,?,?,1,?,?) ON CONFLICT(kind,target_id,year,term) DO UPDATE SET details=excluded.details,version=activity_books.version+1,updated_by=excluded.updated_by,updated_at=excluded.updated_at`).bind(kind,id,year,term,JSON.stringify(details),user.id,now),db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)').bind(user.id,'activity_book_save','activity_books',kind+':'+id+':'+term,JSON.stringify({year,term,assessmentChanges:changed.length}),now),db.prepare('DELETE FROM excel_import_guard'));
 try{await db.batch(stmts);}catch(e){if(/CHECK constraint failed/i.test(String(e)))throw error('ข้อมูลหรือสิทธิ์เปลี่ยน กรุณาโหลดใหม่',409,'STALE');throw e;}return {ok:true,version:v+1};}
// Pure computation shared by reports and overview: no final failure on incomplete data.
export function assessWeeks(weeks,marks,today){let attended=0,recorded=0;const statuses=weeks.map(w=>{if(w.date>today)return null;const raw=marks.get(w.date);const status=autoKinds.includes(w.type)?'มา':raw?.size===1?[...raw][0]:null;if(status){recorded++;if(status==='มา'||status==='สาย')attended++;}return status;});return {attended,recorded,statuses,result:weeks.length===20&&recorded===20?(attended>=16?'ผ':'มผ'):'รอประเมิน'};}
async function assessmentData(db,user,kind,year,term,id=null){if(!bookKinds.includes(kind))throw error('ประเภทกิจกรรมไม่ถูกต้อง');if(id){const t=await bookTarget(db,user,kind,id);if(t.year!==year)throw error('ปีไม่ตรงกับกิจกรรม');}else access(user,'admin','super_admin');
 const cal=await calendarGet(db,year,term),where=`r.year=? AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id) ${kind==='scout'?'AND r.grade BETWEEN 1 AND 3':''} ${id?(kind==='club'?'AND s.club_id=?':'AND s.room_id=?'):''}`,args=id?[year,id]:[year];
 const roster=(await db.prepare(`SELECT s.id,s.student_no,s.roll_no,s.prefix,s.first_name,s.last_name,s.room_id,s.club_id,r.grade,r.room_no FROM students s JOIN rooms r ON r.id=s.room_id WHERE ${where} ORDER BY r.grade,r.room_no,CASE WHEN s.roll_no IS NULL THEN 1 ELSE 0 END,s.roll_no,s.student_no`).bind(...args).all()).results;
 const tab=kind==='club'?'activity':kind==='scout'?'scout':'community';
 const marks=(await db.prepare(`SELECT a.student_id,x.activity_date AS date,a.status FROM ${tab}_attendance a JOIN ${tab}_sessions x ON x.id=a.session_id JOIN students s ON s.id=a.student_id JOIN rooms r ON r.id=s.room_id ${kind==='club'?'JOIN clubs c ON c.id=x.target_id AND c.year=r.year':'JOIN rooms oldroom ON oldroom.id=x.room_id AND oldroom.year=r.year'} WHERE x.term=? AND a.status IS NOT NULL ${kind==='club'?"AND x.kind='club'":''} AND ${where}`).bind(term,...args).all()).results;
 const byStudent=new Map();for(const m of marks){if(!byStudent.has(m.student_id))byStudent.set(m.student_id,new Map());const days=byStudent.get(m.student_id);if(!days.has(m.date))days.set(m.date,new Set());days.get(m.date).add(m.status);}
 const today=bangkokToday(),students=roster.map(s=>({...s,...assessWeeks(cal.weeks,byStudent.get(s.id)||new Map(),today)}));
 // Unassigned club students must never pass on holiday credits alone.
 if(kind==='club')for(const s of students)if(!s.club_id)s.result='รอประเมิน';
 const books=(await db.prepare(`SELECT target_id,details FROM activity_books WHERE kind=? AND year=? AND term=?${id?' AND target_id=?':''}`).bind(kind,year,term,...(id?[id]:[])).all()).results;
 const notesByTarget=new Map(books.map(b=>[b.target_id,normalizeAssessmentNotes(JSON.parse(b.details).assessmentNotes)]));
 return {calendar:cal,students:students.map(s=>applyAssessmentNote(s,notesByTarget.get(kind==='club'?s.club_id:s.room_id)?.[s.id],kind))};}
async function bookGet(db,user,url){const kind=required(url.searchParams.get('kind'),'กิจกรรม',20),id=required(url.searchParams.get('id'),'กลุ่ม',80),{year,term}=schoolPeriod(Object.fromEntries(url.searchParams)),target=await bookTarget(db,user,kind,id);const report=await assessmentData(db,user,kind,year,term,id);const row=await db.prepare('SELECT details,version FROM activity_books WHERE kind=? AND target_id=? AND year=? AND term=?').bind(kind,id,year,term).first();const saved=row?JSON.parse(row.details):{},assessmentNotes=normalizeAssessmentNotes(saved.assessmentNotes);return {...report,students:report.students.map(s=>applyAssessmentNote({...s,result:s.automatic_result},assessmentNotes[s.id],kind)),kind,id,year,term,label:kind==='club'?target.name:`ม.${target.grade}/${target.room_no}`,version:row?.version||0,details:{...bookDetails({details:saved},kind,target.name),assessmentNotes}};}
async function assessmentOverview(db,user,url){access(user,'admin','super_admin');const kind=required(url.searchParams.get('kind'),'กิจกรรม',20),{year,term}=schoolPeriod(Object.fromEntries(url.searchParams));const data=await assessmentData(db,user,kind,year,term);const rooms=(await db.prepare(`SELECT id,grade,room_no FROM rooms WHERE year=? ${kind==='scout'?'AND grade BETWEEN 1 AND 3':''} ORDER BY grade,room_no`).bind(year).all()).results;const roomId=url.searchParams.get('room_id');if(roomId&&!rooms.some(r=>r.id===roomId))throw error('ไม่พบห้องเรียนในปีที่เลือก',404);return {configured:data.calendar.weeks.length===20,students:roomId?data.students.filter(s=>s.room_id===roomId).map(s=>({id:s.id,student_no:s.student_no,prefix:s.prefix,first_name:s.first_name,last_name:s.last_name,club_id:s.club_id,attended:s.attended,recorded:s.recorded,result:s.result,assessment_reason:s.assessment_reason,assessment_note:s.assessment_note})):undefined,items:rooms.map(r=>{const a=data.students.filter(s=>s.room_id===r.id);return {...r,total:a.length,passed:a.filter(s=>s.result==='ผ').length,failed:a.filter(s=>s.result==='มผ').length,pending:a.filter(s=>s.result==='รอประเมิน').length};})};}
export async function onRequest({request,env}) {
  const url=new URL(request.url), route=url.pathname.replace(/^\/api\/?/,'').replace(/\/+$/,'');
  try {
    if(!env.DB) throw error('ยังไม่ได้ผูก D1 Database ชื่อ DB กับ Cloudflare Pages',503,'MISSING_DB');
    const db=env.DB;
    if(request.method==='OPTIONS') throw error('Method not allowed',405);
    if(!['GET','POST','PATCH'].includes(request.method)) throw error('Method not allowed',405);
    if(request.method!=='GET') {
      const origin=request.headers.get('origin');
      if(origin && origin!==url.origin) throw error('Cross-site request blocked',403,'ORIGIN');
      if(request.headers.get('sec-fetch-site')==='cross-site') throw error('Cross-site request blocked',403,'ORIGIN');
    }
    if(route==='status') { requireMethod(request.method,'GET'); const first=await db.prepare('SELECT 1 AS ok FROM users LIMIT 1').first(); return json({ready:true,setup_required:!first,version:'1.10.0'}); }
    if(route==='setup') {requireMethod(request.method,'POST');return await setup(db,request,env);}
    if(route==='auth/login') {requireMethod(request.method,'POST');return await login(db,request);}
    if(route==='auth/logout') {requireMethod(request.method,'POST');const token=cookieToken(request);if(token)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run();return json({ok:true},200,{'Set-Cookie':cookie('',0)});}
    const user=await who(db,request);if(!user) throw error('กรุณาเข้าสู่ระบบ',401,'UNAUTHORIZED');
    if(route==='calendar'&&request.method==='GET'){const {year,term}=schoolPeriod(Object.fromEntries(url.searchParams));return json(await calendarGet(db,year,term));}
    if(route==='calendar'&&request.method==='POST')return json(await calendarSave(db,user,request));
    if(route==='books'&&request.method==='GET')return json(await bookGet(db,user,url));
    if(route==='books'&&request.method==='POST')return json(await bookSave(db,user,request));
    if(route==='assessment/overview'){requireMethod(request.method,'GET');return json(await assessmentOverview(db,user,url));}
    if(route==='scout/attendance'){requireMethod(request.method,'GET');return json(await scoutAttendance(db,user,url));}
    if(route==='scout/dates'){requireMethod(request.method,'GET');return json(await scoutDates(db,user,url));}
    if(route==='scout/mark'){requireMethod(request.method,'POST');return json(await scoutMark(db,user,request));}
    if(route==='auth/me') {requireMethod(request.method,'GET');return json({user});}
    if(route==='auth/change-password') {
      requireMethod(request.method,'POST'); const p=await body(request);
      const record=await db.prepare('SELECT * FROM users WHERE id=?').bind(user.id).first();
      const verify=await passwordHash(String(p.old_password||''),record.password_salt);
      if(!constantEqual(verify,record.password_hash)) throw error('รหัสผ่านเดิมไม่ถูกต้อง',403,'WRONG_PASSWORD');
      const salt=randomHex(16), nextHash=await passwordHash(validPassword(p.new_password),salt);
      await db.batch([
        db.prepare('UPDATE users SET password_salt=?,password_hash=? WHERE id=?').bind(salt,nextHash,user.id),
        db.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id),
        db.prepare('INSERT INTO audit_log(actor_id,action,entity_type,entity_id,details,at) VALUES(?,?,?,?,?,?)').bind(user.id,'change_password','user',user.id,'{}',sqlNow())
      ]);
      return json({ok:true,login_again:true},200,{'Set-Cookie':cookie('',0)});
    }
    if(route==='club-import/allowed') {requireMethod(request.method,'GET');if(!canClubImport(user))throw error('ไม่ได้รับสิทธิ์นำเข้าชุมนุม',403);const items=await db.prepare(`SELECT c.id,c.name,c.capacity,c.active,c.year,COUNT(s.id) AS members FROM clubs c LEFT JOIN students s ON s.club_id=c.id AND s.status='active' AND NOT EXISTS(SELECT 1 FROM student_archives a WHERE a.student_id=s.id) WHERE c.active=1 AND ${isAdmin(user)?'1=1':'c.id IN(SELECT club_id FROM teacher_clubs WHERE user_id=?)'} GROUP BY c.id ORDER BY c.name`).bind(...(isAdmin(user)?[]:[user.id])).all();return json({items:items.results});}
    if(route==='club-import/preview') {requireMethod(request.method,'POST');return json(await clubImportPreview(db,user,request));}
    if(route==='club-import/commit') {requireMethod(request.method,'POST');return json(await clubImportCommit(db,user,request));}
    if(route==='club-import/history') {requireMethod(request.method,'GET');return json(await clubImportHistory(db,user));}
    if(route==='export/club-members') {requireMethod(request.method,'GET');return await exportClubMembers(db,user,url);}
    if(route==='attendance/roster') {requireMethod(request.method,'GET');return json(await activityRoster(db,user,url));}
    if(route==='attendance/dates') {requireMethod(request.method,'GET');return json(await activityDates(db,user,url));}
    if(route==='attendance/mark') {requireMethod(request.method,'POST');return json(await activityMark(db,user,request));}
    if(route==='community/attendance') {requireMethod(request.method,'GET');return json(await communityAttendance(db,user,url));}
    if(route==='community/dates') {requireMethod(request.method,'GET');return json(await communityDates(db,user,url));}
    if(route==='community/mark') {requireMethod(request.method,'POST');return json(await communityMark(db,user,request));}
    if(route==='import/preview') {requireMethod(request.method,'POST');return json(await importPreview(db,user,request));}
    if(route==='import/commit') {requireMethod(request.method,'POST');return json(await importCommit(db,user,request));}
    if(route==='import/history') {requireMethod(request.method,'GET');return json(await importHistory(db,user));}
    if(route==='dashboard/rooms') {requireMethod(request.method,'GET');return json(await dashboardRooms(db,user));}
    if(route==='forms/options') {requireMethod(request.method,'GET');return json(await formsOptions(db,user));}
    if(route==='forms/data') {requireMethod(request.method,'GET');return json(await formsData(db,user,url));}
    if(route==='dashboard') {requireMethod(request.method,'GET');return json(await getDashboard(db,user));}
    if(route==='rooms') {requireMethod(request.method,'GET');return json({items:await listRooms(db,user)});}
    if(route==='clubs' && request.method==='GET')return json({items:await listClubs(db,user)});
    if(route==='clubs' && request.method==='POST')return json(await clubSave(db,user,request,null),201);
    if(route.startsWith('clubs/')&&request.method==='PATCH')return json(await clubSave(db,user,request,route.split('/')[1]));
    if(route==='students/archived'&&request.method==='GET')return json(await listArchivedStudents(db,user,url));
    if(route==='students'&&request.method==='GET')return json(await listStudents(db,user,url));
    if(route==='students'&&request.method==='POST')return json(await createStudent(db,user,request),201);
    if(route.startsWith('students/')&&request.method==='PATCH')return json(await updateStudent(db,user,route.split('/')[1],request));
    if(/^students\/[^/]+\/archive$/.test(route)){requireMethod(request.method,'POST');return json(await archiveStudent(db,user,route.split('/')[1],request));}
    if(/^students\/[^/]+\/restore$/.test(route)){requireMethod(request.method,'POST');return json(await restoreStudent(db,user,route.split('/')[1],request));}
    if(route==='memberships'&&request.method==='POST')return json(await transferClub(db,user,request));
    if(route==='users'&&request.method==='GET')return json(await listUsers(db,user));
    if(route==='users'&&request.method==='POST')return json(await addUser(db,user,request),201);
    if(/^users\/[^/]+\/remove$/.test(route)){requireMethod(request.method,'POST');return json(await removeUser(db,user,route.split('/')[1],request));}
    if(/^users\/[^/]+\/restore$/.test(route)){requireMethod(request.method,'POST');return json(await restoreUser(db,user,route.split('/')[1],request));}
    if(/^users\/[^/]+\/purge$/.test(route)){requireMethod(request.method,'POST');return json(await purgeRemovedAccount(db,user,route.split('/')[1],request));}
    if(route==='assignments'&&request.method==='POST')return json(await assignTeacher(db,user,request));
    if(route==='audit/user-removals'){requireMethod(request.method,'GET');return json(await listUserRemovalHistory(db,user,url));}
    if(/^audit\/user-removals\/[^/]+\/purge$/.test(route)){
      requireMethod(request.method,'POST');return json(await purgeUserRemovalHistory(db,user,route.split('/')[2],request));
    }
    if(route==='audit'&&request.method==='GET') {access(user,'super_admin','admin');const q=await db.prepare(`SELECT a.id,a.at,a.action,a.entity_type,a.entity_id,a.details,u.display_name AS actor
      FROM audit_log a JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 100`).all();return json({items:q.results});}
    if(route==='export/students'&&request.method==='GET')return await exportStudents(db,user);
    throw error('ไม่พบ API ที่ร้องขอ',404,'NOT_FOUND');
  }catch(e){
    const status=(Number.isInteger(e.status)&&e.status>=400&&e.status<600)?e.status:500;
    if(status===500) console.error('SchoolHub API failure',e);
    const message=status===500?'เซิร์ฟเวอร์ขัดข้อง กรุณาลองใหม่หรือติดต่อผู้ดูแล':e.message;
    return json({error:message,code:e.code||'ERROR'},status);
  }
}

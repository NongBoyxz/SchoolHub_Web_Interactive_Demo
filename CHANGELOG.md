## 1.10.6 — Assessment room list visibility

- Hide the room overview while student details are open, including loading and error states.
- Restore the same room list and focus on return; retain deep-link routing.
- Keep a recovery back button if the detail panel is hidden by external CSS.
- No database changes.

## 1.10.5 — URL navigation and deep links

- เพิ่ม Hash Router ภายใต้ `/app/` สำหรับทุกเมนูและหน้ากิจกรรม รองรับ Back/Forward และเปิด URL เดิมหลังเข้าสู่ระบบหรือรีเฟรช
- เก็บตัวเลือกชุมนุม/ห้อง ภาคเรียน วันที่เช็กชื่อ ตัวกรองห้อง/ชุมนุม หน้ารายชื่อ และห้องที่เปิดดูผลประเมินใน URL โดยไม่เก็บชื่อ เลขประจำตัว หรือคำค้นหานักเรียน
- ตรวจสิทธิ์เมนูตามบัญชีเดิมก่อนเปิดหน้า; API และ D1 ยังใช้การตรวจสิทธิ์เดิม
- แจ้งเตือนเมื่อเปลี่ยนหน้าทั้งผ่านเมนูและประวัติเบราว์เซอร์ขณะที่ฟอร์มสมุดกิจกรรมมีการแก้ไขที่ยังไม่บันทึก
- ไม่แก้การจัดเก็บภาพชั่วคราว ไม่เพิ่ม migration และไม่ต้องตั้งค่า rewrite ใน Cloudflare Pages

## 1.10.4 — Assessment detail visibility and recovery

- Rename ad-prefixed CSS selectors to neutral SchoolHub selectors to avoid potential cosmetic filtering.
- Preserve the room overview when opening details. Restore visible error messages even when rendering fails.
- Test with simulated cosmetic filtering and API/render errors. No schema or assessment logic changes.

## 1.10.3 — In-page assessment details

- Replace the assessment dialog with a normal in-page detail view.
- Restore the room list with its original event handlers on back.
- Keep filters, room-scoped API, retry, and responsive cards.
- Use an external scoped stylesheet, without inline styles or Shadow DOM.
- No database migration.

## 1.10.2 — Assessment dialog layout fix

- Isolate the assessment detail dialog in Shadow DOM to avoid global dialog CSS collisions.
- Give the panel explicit viewport-based height and a scrollable body; retain loading, filters and retry.

## 1.10.1 — Assessment detail dialog
- เปลี่ยนดูเหตุผลเป็นดูรายละเอียด เปิดหน้าต่างทันที ไม่ต้องเลื่อนท้ายตาราง
- แสดงทุกสถานะเป็นค่าเริ่มต้น ค้นหาชื่อ/เลขประจำตัวและกรองผล พร้อมสถานะโหลด ลองใหม่ และยกเลิกคำขอเมื่อปิด
- รองรับการ์ดบนมือถือและตารางบนจอใหญ่ โดยใช้ API และสิทธิ์เดิม ไม่ต้อง migration

## 1.10.0 — Club transfer, membership coverage and assessment reasons
- ย้ายเมนูย้ายชุมนุมจากรายชื่อนักเรียนไปหมวดชุมนุม พร้อมค้นหาและกรองผู้ยังไม่มีชุมนุม
- Dashboard แสดงจำนวนและเปอร์เซ็นต์ผู้ยังไม่มีชุมนุม (นักเรียน active ไม่ถูก archive ตามขอบเขตบัญชีเดิม ทุกปีที่อยู่ในทะเบียน)
- เพิ่มหมายเหตุรายบุคคลและตัวเลือกไม่ผ่านเกณฑ์อื่นสำหรับชุมนุม บำเพ็ญประโยชน์ ลูกเสือ; เก็บใน JSON ของ activity_books เดิม แยกกลุ่ม ปี ภาคเรียน
- คงเกณฑ์เวลาเรียน 16/20 และสถานะรอประเมินเมื่อข้อมูลยังไม่ครบ; ไม่อนุญาตบังคับผ่านหากเวลาเรียนไม่ครบ
- Admin เปิดดูรายละเอียดรายห้องและกรองผลได้; หมายเหตุส่งออกในแบบประเมิน PDF/Excel
- เพิ่มชุดทดสอบ API ด้วย SQLite fixture และสคริปต์แก้ assertion ไอคอนเก่าจาก v1.9.9

## 1.9.9 — Minimal SVG icons and adaptive student names

- PDF reduces only overflowing first-name and surname cells; base size 14 pt.
- XLSX uses the original 14 pt name font with shrink-to-fit; cover signer typography unchanged.
- Original neutral monochrome SVG icons replace pictographic emoji across navigation, dashboard, actions and photo tools.
- No database migration.

## 1.9.7 — PDF font and iPhone photo picker

- PDF uses existing embedded TH SarabunPSK font at runtime, adjusts cover and other document typography and positions.
- Native file picker, delayed input reset, content sniffing, image decode fallbacks and 30 MB source limit; downsample to 2000 px before storing. HEIC requires browser decoding support.
- No database migration or replacement template.

## 1.9.6 — Editable cover signatories and touch-friendly layout

- เพิ่มชื่อผู้ลงนาม 5 ตำแหน่งในหน้าปก บันทึกใน JSON ของ activity_books เดิม แยกตามกิจกรรม/ปี/ภาคเรียน ไม่เพิ่ม migration
- แม่แบบ Word ใหม่ 2 ไฟล์ เก็บแม่แบบเดิมไว้ พร้อมช่องชื่อที่แก้ไขได้และโลโก้เดิม
- PDF เพิ่มส่วนลงนามรองผู้อำนวยการ ผู้อำนวยการ และตัวเลือกอนุมัติ/ไม่อนุมัติที่เว้นไว้
- เมนูแบบ Drawer บนจอเล็ก/จอสัมผัส, ฟอร์ม 16px, ปุ่มสัมผัส 44px, เช็กชื่อแบบการ์ดบนมือถือ, ตารางเลื่อนภายในกรอบ
- ลดขนาดภาพด้านยาวไม่เกิน 3000px ก่อนเก็บสำหรับครอป, วาดตาม animation frame, สลับโหมดเลื่อนหน้า/ปรับภาพได้
- เพิ่มการเลือก HEIC เฉพาะเมื่อเบราว์เซอร์เปิดได้ และใช้ MIME ที่เหมาะสมสำหรับ Word/Excel

## 1.9.5 — PDF layout refinement and selectable photo layouts

- ปรับตัวสร้าง PDF รวมเล่มให้ยึดตำแหน่งใกล้เคียงแบบฟอร์มจริงมากขึ้น
- เพิ่มการดึงโลโก้ 2 จุดจากแม่แบบหน้าปกสำหรับ PDF
- ปรับหน้าภาพประกอบใน PDF ให้คล้ายเอกสารตัวอย่างมากขึ้น
- เพิ่มตัวเลือกการแบ่งช่องภาพเมื่อมีมากกว่า 1 รูป
  - 2 รูป: ซ้าย-ขวา หรือ บน-ล่าง
  - 3 รูป: ซ้ายใหญ่+ขวา 2 ช่อง หรือ บนกว้าง+ล่าง 2 ช่อง
  - 4 รูป: ตาราง 2×2
- ใช้เลย์เอาต์ภาพที่เลือกได้ทั้งพรีวิว, Word หน้าภาพประกอบ และ PDF รวมเล่ม
- อัปเดตเลขเวอร์ชันหน้าเว็บและ `/api/status` เป็น 1.9.5

# SchoolHub v1.9.3 — 2026-12-01

- Activity book photos: append up to four images across multiple picker selections or drag-and-drop batches. Preserve existing photo objects and crop values; layouts reflow to match photo count. Reject excess and invalid files without replacing existing images. Add per-image removal and live image count.
- Remove the duplicate sidebar group “แบบฟอร์มและรายงาน”. Keep CSV roster export and generic other-activity forms (including blank forms and the original template download) under Students and Classrooms; activity-specific assessment/schedule exports stay within their activity tabs.
- No database schema or template changes. Browser photo drafts remain local and temporary.

# v1.9.2 — Direct photo crop

- Replace photo sliders with pointer dragging, wheel zoom and two-finger pinch.
- Select and reset individual images; preserve existing layout, export and in-memory drafts.
- No database migration. Local unit/event tests passed; browser and full deployment pending verification.

## v1.9.1 — เมนูเช็กชื่อในกิจกรรม / แบบประเมินตามชั้นปี นศท.

- ย้ายเช็กชื่อตามห้อง ชุมนุม บำเพ็ญประโยชน์ และลูกเสือ ไปเป็นเมนูย่อยแรกในหมวดของตัวเอง; ไม่มีหมวดเช็กชื่อแยกใน Sidebar
- สมุดกิจกรรมและการดาวน์โหลดแบบประเมินจากหน้าเช็กชื่อ: กิจกรรมทั่วไป 1 ไฟล์/1 Worksheet; ชุมนุมชื่อที่มีคำว่า นักศึกษาวิชาทหาร 3 ไฟล์ ปี 1–3 (แม้บางปีไม่มีสมาชิก)
- นศท. ค่าเริ่มต้น ม.4/5/6 = ปี 1/2/3; ครูแก้รายบุคคลและบันทึกได้ในรายละเอียดสมุดกิจกรรมเดิม. รายชื่อที่ไม่มีชั้นปีจะไม่ถูกตัดทิ้ง แต่ระบบแจ้งให้กำหนดก่อนส่งออก
- ไม่แบ่งทุก 25 คน; ขยายแถวและช่วงพิมพ์เพื่อคงรายชื่อทั้งหมดในแผ่นงานเดียว; รายชื่อจำนวนมากอาจทำให้ตัวพิมพ์ A4 เล็กลง
- ไม่เพิ่ม migration; ต้องมีฐาน v1.9.0 และไฟล์ต้นฉบับเดิมใน repo. ดู INSTALL_TH_v1.9.1.md สำหรับขั้นตอน

## v1.8.2 — Photo preview decoding hotfix (no database migration)

- Read uploaded images with FileReader (Data URL) first, with an object-URL fallback.
- Move the successfully decoded image directly into the 4:3 preview frame (no second image load).
- Report upload / decode status next to the file input and detect real image signatures.
- Preserve the existing crop-to-Word and attendance features from v1.8.1.

# SchoolHub v1.7.0 — 2026-11-20

- Added `students.roll_no` for actual classroom roll numbers. Roster, attendance, forms and exports sort by grade, room, roll number (unassigned last).
- Added optional validated roll number in the add/edit student dialog. Classroom moves clear the previous room roll by default.
- Added a room-list shortcut to open each classroom's roster.
- Official activity Excel exports now retain **only two related worksheets** per download: club (club attendance + activity schedule), community (community attendance + schedule), or other (two activity worksheets). Extra source sheets and workbook relationships are removed.
- Collapsed the left sidebar into Overview plus 4 expandable navigation groups; no existing screen was removed.
- `migrations/0007_student_roll_numbers.sql` must be applied once before deploying this build.
- **Private student number mapping is distributed separately** and must never be pushed to GitHub.
- 19 local API tests passed; browser XLSX exports were validated and re-imported (2 sheets each).

## v1.6.3 — Permanent removal from the disabled-account list
- Add **ลบถาวร** next to **กู้คืนบัญชี** in **บัญชีที่นำออกแล้ว**.
- Super Admin only; target account must already be inactive.
- Require exact username + phrase ลบถาวร + meaningful reason.
- Prevent login, remove from users list, disallow restoring and free the original username for reuse.
- Keep an anonymized account reference for D1 foreign-key consistency and append an audit event.
- `0006_purged_accounts.sql` adds `purged_at`; run once before deploy.
- No student, room, club or attendance data reset.

# SchoolHub — Changelog

## v1.6.2 — Super Admin purge for account-removal audit entries

- Added dedicated, paginated account-removal audit list (`GET /api/audit/user-removals`) available **only to Super Admin**.
- Super Admin can purge **one exact** `remove_user` audit entry by ID (`POST /api/audit/user-removals/:id/purge`) with mandatory reason and typed confirmation.
- Atomic transaction deletes the selected record and writes a minimal `purge_user_removal_history` audit event. Audit event does not include the removed account username. Other history, user rows, session records and permissions are untouched.
- Added shortcut from **บัญชีและสิทธิ์**, and paginated list/dialog in **ประวัติการแก้ไข**. Pagination covers older removal records not shown in the latest 100 general audit entries.
- Added API test suite scenario for Super Admin/other roles, confirmation, duplicate purge, transaction consistency, and preserving unrelated history.
- No schema migration; existing D1 with real student data remains untouched by deploying these code files.

## v1.6.1 — Super Admin account removal and recovery

- Added account **ลบบัญชี** only for Super Admin, requiring a reason (≥5 characters) and typed confirmation of the exact username.
- Implemented transactional account deactivation (`active=0`), session revocation and teacher room/club assignment removal. No user row is physically removed, protecting historical foreign keys and audit trails.
- Prevented self-removal and removal of the last active Super Admin, including server-side guard against concurrent changes.
- Added a separate list of removed accounts and Super Admin-only **กู้คืนบัญชี**; login is restored but prior grants and teaching assignments are not.
- Fixed list-users API to return club Excel permissions and blocked reassigning a removed teacher.
- Added end-to-end API integration scenarios for authorization, active sessions, reason/username confirmation, audit, restoration and uniqueness.
- No new migration and no student/club/attendance data changes required.


## v1.6.0 — Search counts, manual entry, dashboard by room & official attendance workbook

- Added `total` to `/api/students` filtered responses; page controls use total matches instead of page-length heuristics.
- Added `/api/dashboard/rooms` with counts of **active, non-archived students** in each room, scoped to the user's homeroom rights.
- Simplified the Login view to hide infrastructure and diagnostic implementation text from end users; first-account setup remains distinct.
- Added **type-in rows** as an alternative to uploading `.xlsx/.csv` for student and club member import, continuing to use the same server-side Preview/Commit authorization, duplicate checks, quota limits and history. Every manual edit invalidates any prior preview.
- Added **แบบฟอร์มกิจกรรม** with authenticated `/api/forms/options` and `/api/forms/data`; preserved all six original worksheets from `ตารางเช็คเวลาเรียน 2.69.xlsx`. Blank forms and forms prefilled from authorized room/club rosters are generated on the user's device.
- Recorded attendance marks (`มา/สาย/ลา/ขาด`) are filled **only** for community-service sessions recorded in D1. Club attendance and other activity attendance cannot be filled until those modules exist; missing marks stay blank (never inferred as absences).
- Template dates are cleared unless configured; a starting date fills 20 weekly headings. Memberships spanning >41 students are split into multiple XLSX files within a ZIP without silently dropping students.
- Database: **no schema migration** and **no destructive changes**. Student names and IDs are never placed in public templates or JS bundles.
- Existing v1.5 functionality retained.

## Security notes

Authenticated form-data endpoints enforce homeroom / adviser scope server-side. Files are created in the browser; the XLSX source is a blank official form and contains no student records. ZIPs from the application may contain students' private information: store and share accordingly.

## v1.8.0 — ภาพประกอบกิจกรรม / เช็กชื่อ 3 ประเภท / ฟ้า–ขาว–ทอง / มือถือ

- เพิ่มแบบฟอร์ม Word A4 ภาพประกอบชุมนุมและบำเพ็ญประโยชน์ **แยกไฟล์**; อ้างอิงหัวข้อและกรอบภาพสี่เหลี่ยมจากเอกสารต้นฉบับ `.doc`, อัปโหลดและครอปรูปอัตราส่วน 4:3 ก่อนสร้าง `.docx` ในเบราว์เซอร์ (ไม่มีข้อมูลรูปส่งเข้า D1 หรือ CDN)
- เพิ่ม Migration **0008** เพื่อเช็กชื่อตามห้องและเช็กชื่อชุมนุม โดยรักษาการเช็กชื่อบำเพ็ญประโยชน์ไว้คนละชุดตาราง
- ตรวจสิทธิ์ผู้ใช้ใน API และบันทึกประวัติ; optimistic concurrency ไม่เขียนทับงานครูคนอื่น
- เพิ่มเช็กชื่อชุมนุมจาก D1 เป็นแหล่งข้อมูลสำหรับแบบฟอร์มเวลาเรียนชุมนุม
- แยกหมวดบำเพ็ญประโยชน์ออกมาเป็นเมนูหลัก และเพิ่มหมวดเช็กชื่อพร้อมเมนูย่อย 3 ประเภท
- ธีมฟ้า–ขาว–ทองแบบเรียบ, เมนูมือถือแบบ overlay, สถานะแบบแตะง่าย, ตารางแบบการ์ดบนจอเล็ก
- ปรับคำสั่ง `npm run check` ให้ใช้ได้ทั้ง Windows PowerShell และ Ubuntu
- ไม่มีการลบหรือแก้เลขประจำตัวนักเรียนเดิมใน Migration และไม่มีทะเบียนจริงใน Source Code


## v1.8.1 — ปรับ UX เช็กชื่อ, ครอปภาพ, ดาวน์โหลดฟอร์มตรงหน้าเช็กชื่อ

- ปรับตัวอย่างภาพที่แนบเป็น `<img>` ในกรอบครอป 4:3 บนหน้าจอ และ canvas สำหรับสร้างภาพจริงตอนดาวน์โหลด Word
- แก้ checkbox ใน modal แก้ไขชุมนุมให้มีขนาดปกติ
- รวม UI เช็กชื่อห้อง/ชุมนุม/บำเพ็ญประโยชน์เป็นปุ่มสถานะ 5 ค่าในฟังก์ชันเดียว
- จุดเช็กชื่อบำเพ็ญประโยชน์เหลือ 1 จุดในหมวดเช็กชื่อ; คงหมวดบำเพ็ญประโยชน์สำหรับรูปกิจกรรม
- ปุ่มสร้างแบบฟอร์มเวลาเรียน XLSX จากหน้าเช็กชื่อแต่ละประเภท และแบบฟอร์มเปล่า โดยรักษา 2 Worksheet สำหรับประเภทนั้น
- API `forms/data?kind=room` ดึงบันทึกเช็กชื่อตามห้องที่มีจริง, รักษาการตรวจสิทธิ์ครูในเซิร์ฟเวอร์
- เอาข้อความและลิงก์เว็บจำลองเดิมออกจาก UI; เพิ่ม cache-bust version 1.8.1
- ไม่มี migration; ไม่เขียนทับหรือรีเซ็ตข้อมูล D1; Regression tests 27/27

## 1.9.0 — Activity books
- Central versioned 20-week calendar, holiday/exam/closure derived attendance, final 16/20 assessment when all weeks resolved.
- Admin per-room assessment overview; separate room-scoped scout attendance (grades 1–3).
- Versioned book metadata with editable learning outcomes and schedule; grade/cohort-labeled pages, official cover logos, local photo collage and ordered Office ZIP.
- Local offline PDF converter for the ZIP; no direct browser PDF service. Scout uses adapted community form until an official scout template is supplied.
- Additive migration 0009; no existing records reset. 32 tests passed on local synthetic database.

## 1.9.4 — Activity book download and name columns
- Both legacy and activity-book XLSX exports put prefix + first name in D and surname in E; separate headings, widen the name columns, clear stale cells, remove manual print breaks, and define print areas for retained sheets.
- Whole-book ZIP and PDF downloads use the latest authorized report and warn/confirm if the calendar, results, details, or images are incomplete. Unknown dates, marks, totals without recorded marks and pending pass/fail remain blank. Blank photos use a white JPEG in the existing photo template.
- Direct PDF is generated locally as 216-dpi image pages (A4 portrait for cover/schedule/photos and landscape for assessment); it is not a pixel-exact Office conversion and text is not searchable. Large rosters paginate without losing names. Military year grouping remains 3 separate groups; unidentified military years must be corrected rather than guessed.
- No schema changes. Actual uploaded attendance workbook was used for browser tests but not included in the patch. Photo DOCX template was unavailable in the partial source, so ZIP photo tests used a fixture matching its placeholder contract. No live D1 or Cloudflare deployment tests.

## 1.9.8 — Uniform typography and photo toolbar
- Fix overlapping native file picker; dedicated associated label, scoped CSS, grouped touch controls, compact empty state.
- Preserve 1–4 images, layout selection, pan, zoom, delete and iPhone decoding from v1.9.7.
- PDF assessment names use fixed 14 pt and variable-height rows with pagination. Cover signers use fixed 16 pt; long names wrap. Word cover template already uses 16 pt.
- XLSX assessment name cells use original TH SarabunPSK regular 14 pt, with wrap enabled and shrink disabled; keep original borders and fills.
- No database migration. Browser QA uses fixture data and representative base CSS, not deployed site or physical iOS.

# SchoolHub v1.9.6 — อัปเดตชื่อผู้ลงนามและหน้าจอสัมผัส

ใช้กับ Repository ที่ติดตั้ง v1.9.5 แล้ว ไม่ต้อง Migration D1 เพิ่ม

## 1. แตกไฟล์ ZIP

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.6_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.6_Mobile_Cover_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่า branch คือ `schoolhub-v1-1-test` และไม่มีงานค้างก่อนอัปเดต

## 2. สำรองและอัปเดต

```bash
git branch backup-before-v1.9.6 && cp -av "$UPDATE/update/." "$REPO/"
```

ไม่ทับ style.css เดิม ไม่ทับแม่แบบหน้าปกเดิม แต่เพิ่ม responsive.css และแม่แบบ Word รุ่นใหม่ 2 ไฟล์

## 3. ทดสอบ

```bash
npm run check && npm test && git diff --check
```

หากมี Error ให้หยุดก่อน push

## 4. Commit และ Push

```bash
git add public/app/index.html public/app/app.js public/app/activity-book.js public/app/book-pdf.js public/app/form-xlsx.js public/app/photo-report.js public/app/crop-gestures.js public/app/responsive.css public/templates/SchoolHub_Cover_club_v196.docx public/templates/SchoolHub_Cover_community_v196.docx 'functions/api/[[path]].js' tests/cover-responsive.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.9.6.md
git commit -m "SchoolHub v1.9.6 editable cover signers and mobile UI"
git push origin schoolhub-v1-1-test
```

เมื่อ Cloudflare Deploy สำเร็จ เปิดเว็บใหม่ (Ctrl+Shift+R บน Ubuntu) และตรวจ `/api/status` ให้แสดง 1.9.6

## การใช้งาน
- เข้าแท็บกิจกรรม > หน้าปกกิจกรรม > รายชื่อผู้ลงนามหน้าปก
- ตรวจชื่อรองฯ และผู้อำนวยการที่เริ่มจากชื่อในแม่แบบเก่า (ไม่ได้ยืนยันว่าเป็นผู้ดำรงตำแหน่งปัจจุบัน)
- กรอกชื่อแล้วบันทึกก่อนส่งออกทั้งเล่ม; ถ้าครูผู้ลงนามว่าง จะใช้ชื่อครูที่ปรึกษาคนที่ 1
- ชื่ออื่นเว้นว่างได้ ลายเซ็นและช่องอนุมัติยังคงเว้นสำหรับลงนามจริง
- มือถือ/iPad: กด ☰ เพื่อเปิดเมนู, เช็กชื่อด้วยปุ่มใหญ่, เลื่อนตารางด้านข้างเมื่อจำเป็น
- ในพรีวิวภาพ ให้กดสลับ "เลื่อนหน้าแทนปรับภาพ" หากต้องการเลื่อนหน้าผ่านกรอบภาพ
- HEIC รองรับเท่าที่เบราว์เซอร์ถอดรหัสได้ ถ้าเปิดไม่ได้ให้แปลงเป็น JPG

## ขอบเขตทดสอบ
- ทดสอบ Unit Test เฉพาะส่วน 24 รายการผ่าน; Word จริงทั้งสองแม่แบบและ PDF สร้างจาก Chromium ผ่านการตรวจหน้าปกด้วยข้อมูลสมมติ
- ทดสอบ Chromium จำลองจอ 390×844, 820×1180, 1180×820 ด้วย API จำลองและ CSS ฐานจำลอง เนื่องจาก ZIP เป็นชุดอัปเดตไม่ใช่ repository เต็ม
- ยังไม่ได้ทดสอบ Safari/iPad/iPhone เครื่องจริง, stylesheet ฐานจริง, API/D1 จริง หรือ deploy
- PDF ยังเป็นแบบภาพ; Word อาจขึ้นหน้าใหม่หากชื่อหรือข้อความยาวมาก; ลูกเสือยังใช้แม่แบบบำเพ็ญประโยชน์ตามเวอร์ชันเดิม

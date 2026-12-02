# SchoolHub v1.10.5 — URL Routing

ชุดอัปเดตจาก v1.10.4 ไม่ต้อง migration D1 หรือตั้งค่า Cloudflare เพิ่ม

## อัปเดตบน Ubuntu

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.5_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.5_URL_Routing_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่า branch เป็น `schoolhub-v1-1-test` และไม่มีงานที่ยังไม่ได้ commit ก่อนคัดลอก

```bash
git branch backup-before-v1.10.5 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```

เมื่อทดสอบผ่านทั้งหมด

```bash
git add public/app/app.js public/app/index.html public/app/router.js public/app/assessment-details.js 'functions/api/[[path]].js' tests/router.test.mjs tests/assessment-details.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.5.md
git diff --cached --check
git commit -m "SchoolHub v1.10.5 URL routing and deep links"
git push origin schoolhub-v1-1-test
```

ตรวจ `/api/status` ให้ version เป็น 1.10.5 แล้ว Ctrl+Shift+R

## ทดสอบหลัง Deploy

- เปิดเมนูรายชื่อนักเรียน ชุมนุม เช็กชื่อ และหน้าปก: URL เปลี่ยนตามหน้า
- เปลี่ยนชุมนุม/ภาคเรียนบนหน้าสมุดกิจกรรม แล้วรีเฟรช: กลับมายังหน้าและตัวเลือกเดิม
- เปิดรายละเอียดผลประเมินจาก Dashboard แล้วคัดลอก URL: เมื่อเปิดในแท็บใหม่ด้วยบัญชีที่มีสิทธิ์ ควรเปิดรายละเอียดเดิม
- ทดสอบ Back/Forward ของเบราว์เซอร์ และลิงก์เดิมที่ยังไม่มี hash (`/app/`)
- เปิด URL สำหรับ Admin ด้วยบัญชี Teacher: ต้องไม่ข้ามสิทธิ์เดิม
- ทดลองแก้ไขหน้าปกโดยไม่บันทึก แล้วกด Back: ควรได้รับคำเตือน

URL ไม่บันทึกชื่อ/รหัสนักเรียนหรือคำค้นหา และไม่ได้บันทึกข้อมูลที่กรอกหรือภาพกิจกรรมไว้ ภาพยังอยู่ชั่วคราวตามระบบเดิมและหายเมื่อรีเฟรช การเข้าใช้งานลิงก์โดยผู้อื่นต้องมีบัญชีและสิทธิ์ที่เหมาะสม

การตรวจ: ชุดทดสอบที่มีในแพ็กเกจก่อนหน้ารวมทดสอบใหม่ 46/46 ผ่าน; ทดสอบ JS module ของแอปใน Chromium โดยใช้ about:blank + Blob modules และ API จำลอง (xlsx-reader และ CSS ฐานที่ไม่ได้แนบใช้ stub/ไม่โหลด); ทดสอบ Back/Forward, เปิดลิงก์โดยตรง, หน้าเอกสารและตัวเลือก, ผลประเมิน, วันที่เช็กชื่อ, login และสิทธิ์ Teacher ผ่าน ไม่สามารถทดสอบ HTTP navigation ในเครื่องจำลองเนื่องจากถูกบล็อก จึงยังไม่ได้ยืนยันการรีเฟรช HTTP/Cloudflare, CSS จริง หรือ Safari บนอุปกรณ์จริง

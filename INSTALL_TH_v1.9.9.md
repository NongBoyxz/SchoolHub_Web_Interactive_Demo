# SchoolHub v1.9.9 — อัปเดตจาก v1.9.8

- PDF: รายชื่อนักเรียนเริ่ม 14 pt ลดเฉพาะคอลัมน์ชื่อ/นามสกุลที่กว้างไม่พอ ไม่ตัดข้อความ
- Excel: TH SarabunPSK 14 pt พร้อม Shrink to fit สำหรับ D/E (ไม่ขึ้นบรรทัดใหม่)
- ไม่ปรับขนาดผู้ลงนามหน้าปก (16 pt)
- ไอคอน SVG ออกแบบเฉพาะในเว็บ สีเทาบนพื้นสว่างและขาวอมเทาบนพื้นเข้ม ไม่ใช้บริการภายนอก
- ไม่มี migration ใหม่ ต้องมีไฟล์และแม่แบบของ v1.9.8 อยู่ใน Repository แล้ว

## Ubuntu
ดาวน์โหลด ZIP ไปยัง `~/Videos/ครูแพร/gpt/` จากนั้นรันใน Terminal:

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.9_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.9_Minimal_Icons_Name_Fit_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่า branch คือ `schoolhub-v1-1-test` และไม่มีงานค้าง ก่อนรัน:

```bash
git branch backup-before-v1.9.9 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```

หากทดสอบผ่านจึงรัน:

```bash
git add public/app 'functions/api/[[path]].js' tests/cover-responsive.test.mjs tests/pdf-font-photo.test.mjs tests/uniform-typography.test.mjs tests/icons.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.9.9.md
git commit -m "SchoolHub v1.9.9 minimal SVG icons and adaptive student names"
git push origin schoolhub-v1-1-test
```

หลัง Cloudflare Deploy สำเร็จ ตรวจ `curl -s https://schoolhub-v11-staging.pages.dev/api/status` ว่าเป็น 1.9.9 แล้วรีเฟรชแบบ Ctrl+Shift+R หรือโหลดหน้าใหม่บนมือถือ

## การตรวจสอบ
ทดสอบด้วยไฟล์จากชุดอัปเดตก่อนหน้า: Node tests 32 รายการผ่าน; syntax ผ่าน; ยังไม่ยืนยันการแสดงผลบน Safari/D1 จริงและ CSS หลักของ Repository ไม่ได้อยู่ในชุดอัปเดต เบราว์เซอร์ทดสอบถูกจำกัดการเปิด localhost จึงยังไม่ยืนยัน UI และเอกสารที่ render ในรอบนี้

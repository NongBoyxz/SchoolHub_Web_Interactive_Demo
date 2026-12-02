# SchoolHub v1.10.6 — ซ่อนรายชื่อห้องระหว่างดูรายละเอียด

อัปเดตจาก v1.10.5 โดยไม่ต้อง migration D1

## Ubuntu
ดาวน์โหลด ZIP ไว้ที่ ~/Videos/ครูแพร/gpt แล้วรันทีละชุด

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.6_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.6_Assessment_Room_View_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```
ตรวจว่า branch คือ schoolhub-v1-1-test และไม่มีงานแก้ไขค้าง ก่อนทำต่อ

```bash
git branch backup-before-v1.10.6 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```
หากการทดสอบไม่ผ่านให้หยุดก่อน push

```bash
git add public/app/app.js public/app/index.html public/app/router.js public/app/assessment-details.js public/app/assessment-details.css 'functions/api/[[path]].js' tests/router.test.mjs tests/assessment-details.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.6.md
git commit -m "SchoolHub v1.10.6 hide room list during assessment details"
git push origin schoolhub-v1-1-test
```
หลัง Cloudflare Pages deploy ให้ตรวจ `/api/status` ว่าเป็น 1.10.6 แล้วรีเฟรชด้วย Ctrl+Shift+R

ทดสอบ: เปิดภาพรวม > ดูรายละเอียด > ตารางห้องและคำเตือนของตารางเดิมต้องซ่อน; กดกลับไปยังรายชื่อห้องแล้วตารางเดิมต้องกลับมา; ลองรีเฟรช deep link และปุ่ม Back/Forward ของเบราว์เซอร์

ผลทดสอบในชุดอัปเดต: 10/10 (router และ assessment details); Chromium ทดสอบโมดูลจริงร่วมกับ DOM/CSS และ API จำลอง 3 ขนาดหน้าจอ ผ่านการเปิด/ซ่อน/กลับ/โหลดผิดพลาด/ลองอีกครั้ง ไม่ได้ทดสอบ Repository เต็มหรือ D1 จริง การทดสอบหน้าแอปเต็มถูกบล็อกโดยสภาพแวดล้อม

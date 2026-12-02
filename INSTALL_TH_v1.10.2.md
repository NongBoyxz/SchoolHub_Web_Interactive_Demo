# SchoolHub v1.10.2 — แก้หน้าต่างดูรายละเอียดเป็นเส้นขาว
อัปเดตจาก v1.10.1 เท่านั้น ไม่ต้อง Migration D1

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.2_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.2_Assessment_Modal_Fix.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```
ตรวจสอบว่า branch เป็น schoolhub-v1-1-test และไม่มีงานค้างก่อนดำเนินการต่อ

```bash
git branch backup-before-v1.10.2 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```
หากมี Error ให้หยุด ไม่ Push จนกว่าจะแก้ไขเรียบร้อย

```bash
git add public/app/app.js public/app/index.html public/app/assessment-details.js public/app/assessment-details.css public/app/assessment-details-style.js 'functions/api/[[path]].js' tests/assessment-details.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.2.md
git commit -m "SchoolHub v1.10.2 isolate assessment dialog layout"
git push origin schoolhub-v1-1-test
```
หลัง Cloudflare Deploy สำเร็จ ตรวจ `curl -s https://schoolhub-v11-staging.pages.dev/api/status` ต้องเป็น 1.10.2 แล้วกด Ctrl+Shift+R

ทดสอบปุ่มดูรายละเอียดบนหน้า Dashboard แม้ยังไม่มีปฏิทินกลาง ให้เห็นหน้าต่าง รายชื่อทุกสถานะ ปุ่มปิด ช่องค้นหา ตัวกรอง และเลื่อนภายในหน้าต่างได้

การตรวจสอบ: Unit test ที่มีในชุดอัปเดตสะสม 41/41; Chromium ทดสอบส่วนหน้าต่างโดยใส่ CSS จำลองที่บังคับ dialog สูง 0 และ API จำลอง 38 คน ผ่านที่ 1440x900, 390x844, 820x1180 รวมถึงค้นหา กรอง ปิด และลองใหม่ ยังไม่มี CSS หลักของ Repository จริงหรือ Safari และ D1 จริงให้ทดสอบ

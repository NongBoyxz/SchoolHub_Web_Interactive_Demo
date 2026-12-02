# SchoolHub v1.10.1 — Assessment Detail Fix
สำหรับ Repository ที่ติดตั้ง v1.10.0 แล้วเท่านั้น ไม่ต้อง migration D1

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.1_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.1_Assessment_Detail_Fix.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```
ต้องอยู่ที่ schoolhub-v1-1-test และไม่มีงานค้างก่อนดำเนินการ

```bash
git branch backup-before-v1.10.1 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```
หากไม่ผ่านให้หยุดก่อน commit/push

```bash
git add public/app/app.js public/app/index.html public/app/assessment-details.js public/app/assessment-details.css 'functions/api/[[path]].js' tests/assessment-details.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.1.md
git diff --cached --check && git commit -m "SchoolHub v1.10.1 assessment detail dialog" && git push origin schoolhub-v1-1-test
```

```bash
curl -s https://schoolhub-v11-staging.pages.dev/api/status
```
เมื่อได้ version 1.10.1 ให้กด Ctrl+Shift+R แล้วทดสอบ Admin > ภาพรวม > ผลประเมินแยกตามห้อง > ดูรายละเอียด ต้องเปิดหน้าต่างทันที เลือกทั้งหมดเป็นค่าเริ่มต้น แม้ยังไม่มีปฏิทินครบ; สามารถค้นหา กรองผล และปิดได้

ทดสอบชุดที่มี 40/40 รายการผ่าน และทดสอบ component ใน Chromium ด้วยข้อมูลจำลองขนาด 1440x900, 820x1180, 390x844 ผ่านกรณีเปิด/ค้นหา/กรอง/โหลดไม่สำเร็จ/ลองใหม่/ปิดระหว่างโหลด ยังไม่ได้ทดสอบกับ D1, CSS ฐานจริงหรือ Safari บนอุปกรณ์จริง

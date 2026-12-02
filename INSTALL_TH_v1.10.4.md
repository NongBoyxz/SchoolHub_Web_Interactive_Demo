# SchoolHub v1.10.4 — แก้ไขหน้ารายละเอียดผลประเมิน

อัปเดตจาก v1.10.3 ไม่ต้อง migration D1

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.4_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.4_Assessment_Visibility_Fix.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่า branch คือ schoolhub-v1-1-test และไม่มีไฟล์แก้ไขค้าง

```bash
git branch backup-before-v1.10.4 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```

เมื่อทดสอบผ่านทั้งหมด

```bash
git add public/app/app.js public/app/index.html public/app/assessment-details.js public/app/assessment-details.css 'functions/api/[[path]].js' tests/assessment-details.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.4.md
git commit -m "SchoolHub v1.10.4 fix assessment visibility and error recovery"
git push origin schoolhub-v1-1-test
```

ตรวจ /api/status เป็น 1.10.4 หลัง Deploy แล้ว Ctrl+Shift+R ทดสอบปุ่มดูรายละเอียด ตารางห้องเรียนต้องยังอยู่ และรายละเอียดแสดงเหนือรายการห้อง

การทดสอบ: node --check ผ่าน 3 ไฟล์, ชุดทดสอบที่มี 41/41, Chromium DOM fixture 3 ขนาดผ่านพร้อมจำลองตัวกรอง CSS ad- และข้อผิดพลาด API/render. ไม่ได้ตรวจส่วนขยายจริงของผู้ใช้, CSS ต้นฉบับ หรือ D1 จริง จึงยังไม่ยืนยันต้นเหตุบนเครื่องจริง.

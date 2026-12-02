# SchoolHub v1.10.3 — อัปเดตบน Ubuntu

สำหรับ v1.10.2 ไม่ต้อง migration D1

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.3_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.3_In_Page_Assessment_Fix.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่าคือ schoolhub-v1-1-test และไม่มีไฟล์แก้ไขค้าง ก่อนรัน

```bash
git branch backup-before-v1.10.3 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```

หากผ่านทั้งหมด

```bash
git add public/app/app.js public/app/index.html public/app/assessment-details.js public/app/assessment-details.css 'functions/api/[[path]].js' tests/assessment-details.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.3.md
git commit -m "SchoolHub v1.10.3 in-page assessment details"
git push origin schoolhub-v1-1-test
```

หลัง deploy ตรวจ /api/status ให้เป็น 1.10.3 แล้ว Ctrl+Shift+R ทดสอบภาพรวม > ดูรายละเอียด รายการห้องจะถูกแทนด้วยรายชื่อนักเรียน และมีปุ่มกลับไปยังรายชื่อห้อง

การทดสอบ: ชุดทดสอบในชุดจำลองรวม 41 รายการ และ Chromium จำลอง UI 3 ขนาดด้วย API จำลอง (ไม่ได้ใช้ CSS/Cloudflare จริง) การโหลด URL ทดสอบโดยตรงถูกจำกัด จึงใช้ DOM fixture และ CSS ที่ส่งเข้าเบราว์เซอร์แทน ไม่ได้ยืนยันสาเหตุ CSS/CSP ที่แท้จริงบนเว็บจริง

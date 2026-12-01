# SchoolHub v1.9.2 — อัปเดตจาก v1.9.1 (Ubuntu)

ชุดอัปเดตเฉพาะไฟล์ที่เปลี่ยน ไม่ต้องรัน D1 migration และไม่เปลี่ยนแม่แบบเอกสาร
ต้องมี Repository v1.9.1 ครบก่อนเริ่ม รวมทั้งไฟล์ style.css, xlsx-reader.js และแม่แบบเดิม

## 1. ดาวน์โหลด ZIP ไปยัง ~/Videos/ครูแพร/gpt หรือแก้ BASE ให้ตรงกับตำแหน่งจริง
```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.2_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.2_Direct_Photo_Crop_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```
ตรวจสอบว่า branch คือ schoolhub-v1-1-test และไม่มีงานค้าง หากไม่ตรงให้หยุดก่อน

## 2. สำรองและคัดลอกไฟล์
```bash
git branch backup-before-v1.9.2
cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```
ถ้ามี error ห้าม push จนกว่าจะตรวจแก้

## 3. Commit และ Deploy
```bash
git add public/app functions/api scripts/check.mjs tests/api.test.mjs tests/crop-gestures.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.9.2.md
git diff --cached --check
git diff --cached --name-only
git commit -m "SchoolHub v1.9.2 direct photo crop"
git push origin schoolhub-v1-1-test
```
ตรวจ Cloudflare Pages ว่า deployment สำเร็จ เปิด /api/status ต้องแสดง 1.9.2 แล้วกด Ctrl+Shift+R
ทดสอบภาพ 1–4 ภาพ ลากในกรอบ ล้อเมาส์ และ pinch บนมือถือ ทดสอบส่งออก Word และ ZIP
ภาพยังเก็บชั่วคราวในเบราว์เซอร์ ไม่ส่งขึ้น D1

ผลตรวจในชุดอัปเดต: syntax ผ่าน; Node tests 11/11 ผ่าน (รวม pointer/wheel จำลอง); ไม่ได้ทดสอบบน browser จริงเนื่องจาก Chromium ในสภาพแวดล้อมทดสอบเปิดไม่ได้ และไม่ได้ทดสอบ API/D1 ทั้งระบบเนื่องจากไม่มี Repository เต็ม

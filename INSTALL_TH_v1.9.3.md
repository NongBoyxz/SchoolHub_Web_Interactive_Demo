# SchoolHub v1.9.3 — อัปเดตจาก v1.9.2 ผ่าน Ubuntu

ชุดอัปเดตเฉพาะไฟล์ที่เปลี่ยน ไม่ใช่ Repository เต็ม ต้องติดตั้ง v1.9.2 แล้ว ไม่ต้อง Migration D1 หรือแก้ Cloudflare configuration

## 1. ดาวน์โหลด ZIP ลงโฟลเดอร์เดิม
```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.3_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.3_Photo_Append_Drop_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```
ต้องอยู่ใน branch `schoolhub-v1-1-test` และ git status ต้องว่าง หากมีไฟล์ค้าง ให้สำรองงานก่อน

## 2. สำรองและอัปเดต
```bash
git branch backup-before-v1.9.3 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```
หากมี error ให้หยุดก่อน push

## 3. Commit และ Push
```bash
git add public/app functions/api tests/photo-append.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.9.3.md
git diff --cached --check && git diff --cached --name-only
git commit -m "SchoolHub v1.9.3 append photos and simplify reports navigation"
git push origin schoolhub-v1-1-test
```
ตรวจ Deployment บน Cloudflare Pages ให้สำเร็จ เปิด /api/status ตรวจ version 1.9.3 แล้วกด Ctrl+Shift+R ที่หน้าเว็บ

## 4. ทดสอบหลัง Deploy
- เพิ่มรูปทีละไฟล์ 1 → 2 → 3 → 4 ภาพ; ภาพเดิมไม่ถูกแทนที่; ซูมและเลื่อนยังทำได้
- ลากไฟล์จากตัวจัดการไฟล์ลงกรอบรับภาพ; หากเกิน 4 ภาพ รับภาพที่อ่านได้จนเต็ม แล้วแจ้งจำนวนที่ไม่ได้เพิ่ม
- ลบภาพที่เลือกแล้วเพิ่มภาพใหม่ได้; เปลี่ยนไปแท็บส่งออกทั้งเล่มแล้วภาพยังอยู่ใน draft เดิม
- เมนูแบบฟอร์มและรายงานหายไป; นักเรียนและห้องเรียนยังส่งออก CSV และสร้างฟอร์มกิจกรรมอื่นได้
- ทดสอบส่งออก Word/ZIP กับแม่แบบจริง และตรวจการเช็กชื่อ/แบบประเมินตามเดิม

หมายเหตุ: ค่าครอปเดิมคงอยู่ แต่กรอบภาพจะเปลี่ยนตามจำนวนรูปจึงอาจต้องจัดตำแหน่งเพิ่ม ภาพเก็บในหน่วยความจำเบราว์เซอร์ ไม่ได้บันทึกถาวรใน D1

ผลทดสอบในสภาพแวดล้อมพัฒนา: Node unit tests เฉพาะส่วน 16/16, syntax ของไฟล์ที่มี ผ่าน; Chromium ทดสอบตัวแก้ภาพโดยตรงด้วยข้อมูลจำลอง (เลือกไฟล์ทีละรูป, ลากวางจำลองด้วย DataTransfer, เกินจำนวน, ลบ, ไฟล์เสีย, remount, export JPEG 1200×900) ผ่าน ไม่ได้ทดสอบ API/D1 ทั้งระบบหรือส่งออก Word/ZIP ด้วยแม่แบบจริง เนื่องจากไม่มี Repository และแม่แบบทั้งหมด

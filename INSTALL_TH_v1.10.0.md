# SchoolHub v1.10.0 — Ubuntu / GitHub / Cloudflare Pages

อัปเดตจาก v1.9.9 ที่ติดตั้งครบแล้ว ไม่ต้อง Migration ใหม่ (ต้องมี 0009_activity_books.sql ที่ใช้งานอยู่แล้ว) ตรวจสอบว่าไม่มีการแก้ไขค้างก่อนคัดลอกไฟล์ หากยังไม่ได้ commit v1.9.9 ให้จัดการงานเดิมก่อน

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.10.0_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.10.0_Club_Assessment_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ต้องเป็น branch `schoolhub-v1-1-test` และ working tree สะอาดก่อนดำเนินการ

```bash
git branch backup-before-v1.10.0 && cp -av "$UPDATE/update/." "$REPO/"
node scripts/update-legacy-icon-test.mjs
npm run check && npm test && git diff --check
```

หากไม่ผ่านให้หยุด ไม่ต้อง push; สคริปต์ legacy แก้เฉพาะ assertion ที่ยังคาดหวังลูกศรอิโมจิในปุ่มดาวน์โหลดเดิม ไม่ลบการทดสอบ

```bash
git add public/app 'functions/api/[[path]].js' tests/ scripts/update-legacy-icon-test.mjs package.json CHANGELOG.md INSTALL_TH_v1.10.0.md
git diff --cached --check && git commit -m "SchoolHub v1.10.0 club transfer and assessment reasons" && git push origin schoolhub-v1-1-test
```

```bash
curl -s https://schoolhub-v11-staging.pages.dev/api/status
```

เมื่อ deploy สำเร็จควรได้ version 1.10.0 แล้วโหลดหน้าใหม่ (Ctrl+Shift+R)

## วิธีใช้งาน
- ชุมนุม > ย้ายชุมนุม: ค้นหาชื่อ/เลขประจำตัว กรองห้อง ชุมนุม หรือเฉพาะคนที่ยังไม่มีชุมนุม
- ภาพรวม: แถบเปอร์เซ็นต์ผู้ยังไม่มีชุมนุม คำนวณจากนักเรียน active ที่ไม่ถูก archive ในขอบเขตบัญชีเดิม ทุกปีที่อยู่ในทะเบียน โดยนับ club_id เป็น NULL เท่านั้น
- กิจกรรม > แบบประเมิน: กรอกหมายเหตุ หรือเลือกไม่ผ่านเกณฑ์อื่นพร้อมหมายเหตุ (สูงสุด 100 ตัวอักษร) แล้วบันทึก ผลสรุปจะยังรอประเมินจนข้อมูลเวลาเรียนครบ 20 สัปดาห์ และไม่สามารถบังคับผ่านหากเวลาเรียนต่ำกว่า 16/20
- Admin > ภาพรวม > ผลประเมิน: เลือกกิจกรรม ปี ภาคเรียน และกดดูเหตุผลของห้อง กรองไม่ผ่าน/ผ่าน/รอประเมิน/ทั้งหมดได้
- เหตุผลผูกกับเล่มของกิจกรรมและกลุ่มเดิม ไม่ติดไปยังชุมนุมหรือห้องใหม่โดยอัตโนมัติ; ข้อมูลเช็กชื่อเดิมและกฎนับเวลาเรียนคงเดิม
- ทดสอบเฉพาะ 37 รายการจากชุดที่มีและ SQLite fixture ไม่ใช่ D1 จริง และยังไม่ได้ทดสอบ UI บนเบราว์เซอร์หรือการพิมพ์เอกสารจริงในรุ่นนี้

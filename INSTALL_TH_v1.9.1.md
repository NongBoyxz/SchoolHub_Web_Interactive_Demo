# SchoolHub v1.9.1 — คู่มืออัปเดตจาก v1.9.0

ชุดนี้เป็นไฟล์อัปเดตสำหรับ Repository เดิม ไม่ใช่ Source Code ทั้งหมด และยังไม่ได้ Deploy บน Cloudflare จริง

## สิ่งที่เปลี่ยน

- นำหมวดเช็กชื่อแยกออกจาก Sidebar และย้ายเช็กชื่อตามห้องไปที่นักเรียนและห้องเรียน, เช็กชื่อชุมนุมไปที่ชุมนุม, เช็กชื่อบำเพ็ญประโยชน์ไปที่บำเพ็ญประโยชน์, เช็กชื่อลูกเสือไปที่ลูกเสือ โดยอยู่ลำดับแรกของแต่ละหมวด ปุ่มเช็กชื่อด่วนด้านบนยังใช้งานได้
- แบบประเมินในสมุดกิจกรรมและปุ่มดาวน์โหลดจากหน้าเช็กชื่อ: กิจกรรมทั่วไปหนึ่งไฟล์ Excel (หนึ่ง Worksheet); เฉพาะชุมนุมที่ชื่อจริงมีคำว่า “นักศึกษาวิชาทหาร” มีสามไฟล์ (ปี 1–3) ใน ZIP ทั้งสามใบจะถูกสร้างแม้บางชั้นปีไม่มีสมาชิก
- ใช้ค่าเริ่มต้น ม.4 = ปี 1, ม.5 = ปี 2, ม.6 = ปี 3 เนื่องจากระบบเดิมไม่มีทะเบียนชั้นปี นศท. โดยตรง ครูสามารถแก้ชั้นปีรายคนในหน้าแบบประเมินแล้วกดบันทึกก่อนส่งออกทั้งเล่ม หากเป็นระดับชั้นอื่นให้ระบุปีด้วยตนเอง ระบบไม่ละทิ้งรายชื่อที่ไม่ทราบชั้นปี
- ยกเลิกการแบ่งไฟล์เมื่อเกิน 25 คนสำหรับสมุดกิจกรรม ขยายแถวและพื้นที่พิมพ์ตามจำนวนคนจริง โดยยังตั้งค่าพิมพ์ A4 แนวนอน 1 หน้า (รายชื่อมากอาจทำให้ตัวอักษรเล็ก ควรตรวจ Print Preview) เมนูแบบฟอร์มเวลาเรียนเดิมซึ่งเป็นชุดแยกจากสมุดกิจกรรมไม่ถูกเปลี่ยน
- ไม่แก้โครงสร้าง D1: ใช้ JSON ใน activity_books.details เดิมสำหรับชั้นปีรายบุคคล ไม่ต้องรัน Migration เพิ่มเมื่อใช้ v1.9.0 อยู่แล้ว หากยังไม่ได้ติดตั้ง v1.9.0 ให้ทำตามคู่มือ INSTALL_TH_v1.9.md ของชุดเดิมก่อน (รวม migration 0009 ตามเงื่อนไขเดิม)

## Ubuntu — อัปเดตจาก v1.9.0

วาง ZIP ใน `$HOME/Videos/ครูแพร/gpt` ตามที่ใช้ในคู่มือเดิม หรือแก้ BASE ให้ตรงกับตำแหน่งดาวน์โหลดจริง

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.1_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.1_Attendance_Assessment_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่าอยู่ branch `schoolhub-v1-1-test` และไม่มีงานแก้ไขค้างที่ยังไม่ได้สำรอง ก่อนคัดลอก ตรวจว่ามีไฟล์เดิมครบ:

```bash
test -f public/app/xlsx-reader.js && test -f public/templates/SchoolHub_Attendance_2_69_Original.xlsx && test -f migrations/0001_init.sql && test -f migrations/0009_activity_books.sql && echo "Repository prerequisites OK"
```

หากไม่เห็นข้อความ OK ให้หยุดและตรวจ Repository เดิมก่อน จากนั้นคัดลอกชุดอัปเดต (ไม่ลบไฟล์เก่า):

```bash
cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```

ต้องผ่านทั้งหมดก่อนดำเนินการต่อ ตรวจรายการไฟล์ที่จะ Commit ไม่ให้มี SQL สำรอง ข้อมูลนักเรียนจริง รูปกิจกรรม หรือรหัสลับ

```bash
git add functions public/app public/templates/SchoolHub_Cover_club.docx public/templates/SchoolHub_Cover_community.docx migrations/0009_activity_books.sql scripts tests package.json README.md CHANGELOG.md INSTALL_TH_v1.9.1.md
git diff --cached --name-only
git diff --cached --check
git commit -m "SchoolHub v1.9.1 attendance navigation and assessment policy"
git push origin schoolhub-v1-1-test
```

ตรวจ Cloudflare Pages deployment ของ branch เดิม และเปิด `/api/status` บน URL staging ของคุณ: `version` ต้องเป็น `1.9.1` แล้วรีเฟรชเว็บ (Ctrl+Shift+R)

## ตรวจรับหลัง Deploy

1. ทั้ง 4 หมวดต้องมีเช็กชื่อเป็นเมนูย่อยแรกและไม่มีหมวดเช็กชื่อแยก; ทดสอบ Admin และ Teacher ที่มีสิทธิ์ต่างกัน
2. กิจกรรมทั่วไป: เปิดหน้าแบบประเมิน ต้องไม่มีช่องแยกปี/รุ่น; ดาวน์โหลดได้ไฟล์ XLSX เดียว แม้มีมากกว่า 25 คน และตรวจว่ารายชื่อครบ
3. ชุมนุม “นักศึกษาวิชาทหาร”: ตรวจชั้นปีรายบุคคล, เปลี่ยนปีทดสอบกับข้อมูลทดลอง, บันทึก, เปิดใหม่, ดาวน์โหลด ZIP ต้องมี 03_assessment_001.xlsx, 002.xlsx, 003.xlsx ตรงตามปี 1–3 และไม่มีรายชื่อซ้ำ/ตกหล่น
4. ตรวจส่งออกทั้งเล่ม ZIP และ PDF ตามวิธีเดิม รวมถึงจำนวนแบบประเมิน, ช่วงพิมพ์และความอ่านง่ายของ A4 โดยเฉพาะกิจกรรมที่มีรายชื่อมาก
5. ตรวจว่าประวัติการเช็กชื่อ ผลประเมิน เกณฑ์ 16/20 และบัญชี/ข้อมูลเดิมยังอยู่ครบ

## ผลตรวจสอบชุดที่ส่ง

- ตรวจ syntax JavaScript ทุกไฟล์ใน ZIP ผ่าน
- ทดสอบ Node.js เฉพาะชุด activity-book + assessment-policy: 5/5 ผ่าน
- ทดสอบตัวสร้าง Excel ใน Chromium ด้วยแม่แบบ XLSX จำลอง (ไม่ใช่แม่แบบจริง): กิจกรรมทั่วไป 70 คนได้ 1 Worksheet ครบ 70 รายชื่อ; นศท. 70 คนได้ 3 Worksheet แยกไฟล์ 24/23/23 รายชื่อ; ฟอร์มว่าง นศท. ได้ 3 ไฟล์
- ไม่สามารถรัน npm run check และ npm test ทั้งชุดจาก ZIP เพียงอย่างเดียว เพราะไม่มี xlsx-reader.js และ migrations 0001–0008 เดิม; ไม่ได้ทดสอบ API จริง, แม่แบบ Excel ต้นฉบับหรือการพิมพ์ PDF จริงบน Cloudflare ต้องตรวจใน Repository เต็มตามขั้นตอนข้างต้น

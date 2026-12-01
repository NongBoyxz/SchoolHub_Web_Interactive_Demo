# SchoolHub v1.9.0 — คู่มือติดตั้งและทดสอบ (Staging)

อัปเดตจาก v1.8.2 โดยใช้ repository `SchoolHub_Web_Interactive_Demo`, branch `schoolhub-v1-1-test`, D1 `schoolhub-staging`. ต้องมี Node.js 22.13+ ที่รองรับ node:sqlite, Git และ Wrangler ที่ล็อกอินบัญชีเดิมแล้ว

## ขอบเขตและข้อจำกัด
- ปฏิทินกลาง 20 สัปดาห์ ต่อปี/ภาคเรียน: Admin กำหนดวันและประเภทเอง; วันหยุด/สอบ/ปิดภาคเรียนจะนับมาเมื่อถึงวันที่นั้น ไม่สร้างประวัติครูเทียม
- มา/สาย 1, ลา/ขาด 0, ขาดข้อมูลหรือวันที่ยังไม่ถึง = รอประเมิน. เมื่อครบ 20 สัปดาห์ 16 ขึ้นไป = ผ, ต่ำกว่า 16 = มผ. คอลัมน์ผลการเรียนรู้รายข้อใน Excel เว้นว่างให้ครูใช้ตามระเบียบ ไม่สร้างผลการเรียนรู้ขึ้นเอง
- ผลประเมินคำนวณสดจากทะเบียนปัจจุบันและประวัติในปีนั้น ไม่ใช่ snapshot ที่ล็อกผลตอนจบภาคเรียน. นักเรียนที่ย้ายชุมนุมนับประวัติเดิมของภาคเรียนนั้น; วันเดียวกันนับครั้งเดียว; สถานะขัดแย้งให้รอประเมิน
- ลูกเสือเฉพาะ ม.1–3 ตามห้องเรียน ใช้สิทธิ์ครูประจำชั้น. ยังไม่มีต้นฉบับลูกเสือโดยเฉพาะ จึงใช้แม่แบบบำเพ็ญประโยชน์เปลี่ยนหัวเรื่องเป็นลูกเสือ ต้องให้โรงเรียนตรวจรับก่อนใช้ทางการ
- ปก Word ใช้ต้นฉบับที่มีโลโก้ฝังอยู่จริง, Excel ใช้ `ตารางเช็คเวลาเรียน 2.69.xlsx` (ปรับช่วงพิมพ์/ความกว้างและลบวันตายตัวเก่า); หน้าภาพประกอบใช้แม่แบบ v1.8.2 ที่ดัดแปลงจากต้นฉบับ .doc เพื่อให้พิมพ์หน้าเดียว. ไม่มีการวาดโลโก้ใหม่
- แบบประเมินชุดเล่มแบ่งสูงสุด 25 คนต่อหน้า; เลือกแยกระดับชั้นหรือใส่ชื่อรุ่นให้ระดับชั้นเอง. รายละเอียดเอกสารเก็บใน D1, รูป 1–4 ภาพอยู่ในหน่วยความจำของเบราว์เซอร์เท่านั้น ต้องแนบใหม่หากรีเฟรช/ออกจากระบบ. บันทึกรายละเอียดก่อนออกจากแต่ละหน้า
- ZIP ทั้งเล่มดาวน์โหลดจากเว็บได้. PDF รวมทั้งเล่มแปลงแบบออฟไลน์ด้วยสคริปต์ที่จัดให้ ไม่ใช่การดาวน์โหลด PDF โดยตรงจากเว็บ. ต้องติดตั้ง LibreOffice และ pypdf; ไม่ส่งข้อมูลออกไปบริการแปลงไฟล์ภายนอก. ตรวจหน้ากระดาษและฟอนต์ก่อนส่งเอกสารจริง
- ยังไม่ได้ติดตั้งบน Cloudflare จริง; ตรวจบน staging ก่อนใช้ข้อมูลจริง. ไม่ต้องนำเข้าทะเบียนใหม่

## Ubuntu (ใช้ path เดิม)
ดาวน์โหลด ZIP ไปไว้ที่ `/home/admins/Videos/ครูแพร/gpt/` แล้วรันตามลำดับ หยุดเมื่อพบข้อผิดพลาด

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9_Activity_Books_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```
ต้องเป็น `schoolhub-v1-1-test` และไม่มีการแก้ไขค้าง. หากมีเพียง `.wrangler/` ที่ไม่ได้ติดตาม ใช้ `grep -qxF '.wrangler/' .git/info/exclude || printf '\n.wrangler/\n' >> .git/info/exclude`. หากมีไฟล์แก้ไขอื่นให้ตรวจสอบก่อน

```bash
git pull --ff-only origin schoolhub-v1-1-test
node -p "require('./package.json').version"
```
ต้องเป็น 1.8.2 ก่อนดำเนินการต่อ. สำรอง D1 นอก Git repo:

```bash
mkdir -p "$HOME/SchoolHub_backups"
BACKUP="$HOME/SchoolHub_backups/schoolhub-before-v1.9-$(date +%Y%m%d-%H%M%S).sql"
npx wrangler@latest d1 export schoolhub-staging --remote --output="$BACKUP"
ls -lh "$BACKUP"
```
ต้องเห็น export success และไฟล์ไม่ว่าง. **ห้ามเผยแพร่ SQL สำรอง**. ตรวจโครงสร้างฐานข้อมูลเดิมก่อน:

```bash
npx wrangler@latest d1 execute schoolhub-staging --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('activity_sessions','activity_attendance','community_sessions','community_attendance','school_calendar','activity_books','scout_sessions','scout_attendance') ORDER BY name;"
```
ต้องพบสี่ตารางเดิม. หากไม่พบตาราง v1.9 ทั้งสี่ ให้รัน Migration ใหม่แบบเพิ่มอย่างเดียว:

```bash
npx wrangler@latest d1 execute schoolhub-staging --remote --file="$UPDATE/update/migrations/0009_activity_books.sql"
```
ตรวจ query เดิมซ้ำ ต้องพบครบแปดตาราง; หากมีเพียงบางตารางให้หยุดตรวจ schema ไม่รันแก้สุ่ม. migration ใช้ CREATE TABLE/INDEX IF NOT EXISTS ไม่มี DROP/DELETE. จากนั้นคัดลอกไฟล์ (ไม่แตะ SQL สำรอง):

```bash
cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```
คาดหวัง 6 ไฟล์ syntax, 32/32 tests. ตรวจไฟล์ก่อน Commit:

```bash
git add functions public/app public/templates/SchoolHub_Cover_club.docx public/templates/SchoolHub_Cover_community.docx migrations/0009_activity_books.sql scripts tests package.json README.md CHANGELOG.md INSTALL_TH_v1.9.md
git diff --cached --name-only
git diff --cached --check
```
ห้ามมี SQL สำรอง/รายชื่อนักเรียน/รูปกิจกรรมจริงในรายการ. แล้ว commit/push:

```bash
git commit -m "SchoolHub v1.9.0 activity books calendar assessment scouts"
git push origin schoolhub-v1-1-test
```
ตรวจ Deployment ใน Cloudflare Pages และ `/api/status` ต้องเป็น 1.9.0. ไม่ต้องรัน Migration ซ้ำหากติดตั้งครบแล้ว

## ตรวจรับก่อนใช้งานจริง
1. ตรวจจำนวนนักเรียนและบัญชีเดิมไม่หาย และหน้าเดิมยังใช้งานได้
2. Admin → ตั้งค่าระบบ → ปฏิทินกลาง 20 สัปดาห์: เลือกปีและภาคเรียนให้ตรง แล้วกรอกวันที่จริงและกำหนดประเภทวันหยุด/สอบ/ปิดภาคเรียน. ไม่มีปฏิทินที่ seed เอง
3. ตรวจว่า 16/20 = ผ, 15/20 = มผ เมื่อประเมินครบ; วันอัตโนมัตินับมาเมื่อถึงวัน; วันไม่ระบุยังรอประเมิน. อย่าทดลองด้วยการแก้คะแนนจริง
4. เช็กชื่อลูกเสือเฉพาะ ม.1–3; ทดสอบครูที่มี/ไม่มีสิทธิ์
5. ในเมนูชุมนุมหรือบำเพ็ญฯ: กรอกหน้าปก ผลการเรียนรู้ ตารางปฏิบัติ; บันทึกทุกหน้า. เลือกการแบ่งรุ่นในแบบประเมิน; แนบรูปในหน้าภาพประกอบ; ไปส่งออก ZIP โดยไม่รีเฟรช; ตรวจยอดและลำดับเอกสาร
6. Admin ตรวจผลผ่าน/ไม่ผ่าน/รอประเมินแยกห้องใน Dashboard. ตรวจข้อมูลก่อนส่งผลจริง
7. ทดสอบมือถือและ Safari/Chrome ของโรงเรียน (ยังไม่ได้ทดสอบ flow UI ทั้งระบบบนอุปกรณ์จริง)

## PDF รวมทั้งเล่ม (Ubuntu, ทำบนเครื่องส่วนตัว)
ติดตั้งเครื่องมือครั้งเดียว:

```bash
sudo apt install libreoffice python3-venv
python3 -m venv "$HOME/.schoolhub-pdf-venv"
"$HOME/.schoolhub-pdf-venv/bin/pip" install pypdf
```
ดาวน์โหลด ZIP ทั้งเล่มจากหน้าเว็บ แล้วใช้คำสั่ง (แก้ path ชื่อไฟล์ให้ตรงจริง):

```bash
cd "$HOME/SchoolHub_Repo"
"$HOME/.schoolhub-pdf-venv/bin/python" scripts/export-book-pdf.py "$HOME/Downloads/SchoolHub_club_2569_T2_book.zip"
```
จะได้ PDF ชื่อเดียวกับ ZIP; ไม่เขียนทับ PDF เดิม หากมีชื่อซ้ำใช้ `--output /path/new.pdf`. สคริปต์แปลงไฟล์ตามเลขนำหน้าและหยุดหากไฟล์ใดพิมพ์เกินหนึ่งหน้า เพื่อไม่ให้ส่งเอกสารผิดลำดับ. ใช้ฟอนต์ภาษาไทยที่โรงเรียนมีสิทธิ์ใช้งาน. ห้ามใช้เว็บแปลง PDF สาธารณะสำหรับข้อมูลนักเรียน

Windows: ติดตั้ง LibreOffice, Python 3 และ `py -m pip install pypdf` แล้วรัน `py scripts/export-book-pdf.py "E:\Download\SchoolHub_club_2569_T2_book.zip"` จาก repo. หากหา LibreOffice ไม่พบใช้ `--soffice "C:\Program Files\LibreOffice\program\soffice.exe"`

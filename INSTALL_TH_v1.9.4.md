# SchoolHub v1.9.4 — คู่มืออัปเดตบน Ubuntu

อัปเดตจาก v1.9.3 เท่านั้น (GitHub → Cloudflare Pages) ไม่ต้อง migration และไม่ต้องเปลี่ยนฐานข้อมูลหรือแม่แบบเดิม

## 1. ดาวน์โหลด ZIP ไปไว้ใน ~/Videos/ครูแพร/gpt

เปิด Terminal และรันทีละชุด:

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.4_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.4_Book_Download_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ต้องอยู่ branch `schoolhub-v1-1-test` และไม่มีงานที่ยังไม่ commit ก่อนทำขั้นต่อไป หากมีให้หยุดและสำรองงานก่อน

## 2. ตรวจสอบไฟล์เดิมก่อนอัปเดต

```bash
for f in public/app/xlsx-reader.js public/app/crop-gestures.js public/app/assessment-policy.js public/templates/SchoolHub_Attendance_2_69_Original.xlsx public/templates/SchoolHub_Cover_club.docx public/templates/SchoolHub_Cover_community.docx public/templates/SchoolHub_Photo_Club_Template.docx public/templates/SchoolHub_Photo_Community_Template.docx migrations/0009_activity_books.sql; do
  test -f "$f" || echo "MISSING: $f"
done
```

หากมี MISSING ให้หยุดก่อน: ต้องใช้แม่แบบและไฟล์เดิมที่อยู่ใน repo (ไม่รวมใน ZIP อัปเดตนี้)

## 3. สำรองและคัดลอก

```bash
git branch backup-before-v1.9.4 && \
cp -av "$UPDATE/update/." "$REPO/"
```

## 4. ทดสอบ

```bash
npm run check && npm test && git diff --check
```

หากมี error ให้หยุด ไม่ push จนกว่าจะแก้ไข

## 5. Commit และ Push

```bash
git add public/app/app.js public/app/index.html public/app/activity-book.js public/app/form-xlsx.js public/app/photo-report.js public/app/book-pdf.js 'functions/api/[[path]].js' scripts/check.mjs tests/book-download.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.9.4.md
git diff --cached --check && git diff --cached --stat
```

ตรวจรายการไฟล์ แล้วรัน:

```bash
git commit -m "SchoolHub v1.9.4 separate names and download complete activity books"
git push origin schoolhub-v1-1-test
```

## 6. ตรวจบน Cloudflare Pages

เมื่อ deploy สำเร็จ เปิดเว็บแล้ว Ctrl+Shift+R; ตรวจ `/api/status` ให้ version เป็น 1.9.4

- ส่งออกแบบฟอร์มกิจกรรมอื่น และแบบประเมินชุมนุม/บำเพ็ญ/ลูกเสือ: D = คำนำหน้าและชื่อ, E = นามสกุล; ตรวจ Print Preview ว่าตารางไม่แบ่งแนวนอน
- เข้า ส่งออกเอกสารทั้งเล่ม แล้วทดสอบ ZIP และ PDF โดยไม่ตั้งปฏิทินและไม่ใส่ภาพ: ต้องถามยืนยันก่อนสร้างเอกสาร; กดยกเลิกแล้วไม่โหลดไฟล์
- ทดสอบอีกครั้งเมื่อใส่ข้อมูลและภาพครบ ตรวจการครอปและลำดับหน้า
- ชุมนุมนักศึกษาวิชาทหาร: ZIP มีแบบประเมินสามไฟล์ตามปี 1–3; ถ้าระบุชั้นปีจริงไม่ได้ต้องแก้ในหน้าแบบประเมินก่อน เพื่อไม่จัดนักเรียนผิดกลุ่ม

PDF สร้างในเบราว์เซอร์โดยไม่ส่งข้อมูลไปภายนอก เป็น PDF แบบภาพ 216 dpi ไม่สามารถเลือกข้อความได้ รูปแบบไม่ตรง Word/Excel ทุกจุด ใช้โลโก้โรงเรียนจากแม่แบบจริง แบบประเมิน PDF แบ่งหน้าตามจำนวนรายชื่อ (25 คน/หน้า) และยังแบ่งกลุ่มปีตามเดิม หากต้องการรูปแบบ Word/Excel ตรงต้นฉบับให้ใช้ ZIP หรือสคริปต์แปลง PDF เดิมแบบออฟไลน์

ทดสอบ Chromium ด้วยแม่แบบ Excel ที่ผู้ใช้แนบ, หน้าปกเดิม และแม่แบบภาพประกอบจำลอง (ต้นฉบับภาพประกอบไม่ได้อยู่ในชุดอัปเดตที่ได้รับ); ทดสอบ PDF เปิดจริงและ ZIP/คอลัมน์/พื้นที่พิมพ์จาก XML; ไม่ได้ทดสอบ D1 จริง, LibreOffice Print Preview หรือ deploy จริง

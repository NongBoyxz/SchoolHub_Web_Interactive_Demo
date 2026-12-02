# SchoolHub v1.9.7 — PDF font and iPhone photo update

ใช้ต่อจาก v1.9.6 เท่านั้น ไม่ต้อง Migration D1 หรือแก้แม่แบบเอกสารเดิม

- PDF ใช้ TH SarabunPSK จากฟอนต์ที่ฝังในแม่แบบ Word v196 ที่มีอยู่แล้ว หัวเรื่อง 22/18 pt เนื้อหาหน้าปก 16 pt (ย่อเฉพาะข้อความยาวเมื่อจำเป็น) และปรับตำแหน่งตามรูปอ้างอิง
- รองรับไฟล์ภาพต้นทางสูงสุด 30 MB ต่อรูป ลดด้านยาวเป็นไม่เกิน 2000 พิกเซลก่อนเก็บในหน่วยความจำ ภาพรวมส่งออก 1200×900 เหมือนเดิม
- ใช้ตัวเลือกไฟล์จริงของเครื่อง รออ่านไฟล์ก่อนล้างช่องเลือก และลองหลายวิธีถอดรหัส ภาพ HEIC ขึ้นกับการรองรับของเบราว์เซอร์ ถ้าเปิดไม่ได้ให้ใช้ JPEG ไม่ส่งรูปไปบริการภายนอก
- ทดสอบ Chromium แบบหน้าจอมือถือและ unit tests เฉพาะส่วนแล้ว ยังไม่ได้ทดสอบ iPhone Safari จริง หรือ D1 เต็มระบบ

## อัปเดตผ่าน Ubuntu

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.7_Update"
mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.7_PDF_Font_iPhone_Update.zip" -d "$UPDATE"
cd "$REPO"
git branch --show-current
git status --short
```

ตรวจว่า branch เป็น `schoolhub-v1-1-test` และไม่มีงานที่ยังไม่ได้ commit แล้วตรวจแม่แบบเดิม

```bash
test -f public/templates/SchoolHub_Cover_club_v196.docx && \
test -f public/templates/SchoolHub_Cover_community_v196.docx && \
test -f public/templates/SchoolHub_Cover_club.docx && \
test -f public/templates/SchoolHub_Cover_community.docx && echo "Templates OK"
```

```bash
git branch backup-before-v1.9.7 && cp -av "$UPDATE/update/." "$REPO/"
npm run check && npm test && git diff --check
```

หากผ่านทั้งหมดเท่านั้น:

```bash
git add public/app 'functions/api/[[path]].js' tests/cover-responsive.test.mjs tests/pdf-font-photo.test.mjs package.json CHANGELOG.md INSTALL_TH_v1.9.7.md
git commit -m "SchoolHub v1.9.7 official PDF typography and iPhone photo picker"
git push origin schoolhub-v1-1-test
```

หลัง Deploy ตรวจ `/api/status` ให้ version เป็น 1.9.7 แล้วโหลดหน้าเว็บใหม่ ทดสอบ PDF ทั้งเล่มและเลือกภาพจาก Photos บน iPhone หากยังมีปัญหา ให้ส่งข้อความแจ้งเตือนที่หน้าเว็บ พร้อมชนิดไฟล์และรุ่น iOS

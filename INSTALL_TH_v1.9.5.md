# SchoolHub v1.9.5 — คู่มืออัปเดตบน Ubuntu

อัปเดตครั้งนี้เน้น 2 ส่วนหลัก
- ปรับเลย์เอาต์ PDF รวมเล่มให้ใกล้เคียงแบบฟอร์มจริงมากขึ้น และเพิ่มโลโก้ให้ครบในหน้าปก
- เพิ่มตัวเลือกการแบ่งช่องภาพหลายรูปในหน้าภาพประกอบ

## 1) แตกไฟล์อัปเดต

```bash
BASE="$HOME/Videos/ครูแพร/gpt"
REPO="$HOME/SchoolHub_Repo"
UPDATE="$BASE/SchoolHub_v1.9.5_Update"

mkdir -p "$UPDATE"
unzip -o "$BASE/SchoolHub_v1.9.5_PDF_Layout_Photo_Layout_Update.zip" -d "$UPDATE"
```

## 2) สำรองและคัดลอกไฟล์เข้า Repository

```bash
cd "$REPO"
git branch backup-before-v1.9.5
cp -av "$UPDATE/update/." "$REPO/"
```

## 3) ตรวจสอบและทดสอบเบื้องต้น

```bash
git status --short
node --check public/app/app.js
node --check public/app/activity-book.js
node --check public/app/book-pdf.js
```

## 4) Commit และ Push

```bash
git add public/app/index.html public/app/app.js public/app/activity-book.js public/app/book-pdf.js public/app/form-xlsx.js public/app/photo-report.js 'functions/api/[[path]].js' package.json CHANGELOG.md INSTALL_TH_v1.9.5.md
git commit -m "SchoolHub v1.9.5 refine PDF layout and photo layout presets"
git push origin schoolhub-v1-1-test
```

## 5) หลัง Deploy

- กด `Ctrl + Shift + R` ที่หน้าเว็บ
- ตรวจ `/api/status` ให้ version เป็น `1.9.5`
- ทดสอบหน้าภาพประกอบเมื่อมี 2–4 รูป ว่าสามารถเลือกการแบ่งช่องภาพได้
- ทดสอบดาวน์โหลด PDF ทั้งเล่มอีกครั้ง โดยเฉพาะหน้าปกและหน้าภาพประกอบ

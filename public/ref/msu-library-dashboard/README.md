# MSU Library Dashboard (ต้นแบบ)

แดชบอร์ดสถิติการใช้บริการ สำนักวิทยบริการ มหาวิทยาลัยมหาสารคาม พร้อมโมเดลอาคาร 3D (Three.js r147)

## เปิดดู
- เปิดโฟลเดอร์นี้ใน VS Code แล้วรันด้วยส่วนขยาย Live Server (คลิกขวา index.html > Open with Live Server)
- โหมด Kiosk: เติม `#kiosk` ท้าย URL

## โครงสร้างในไฟล์ index.html
- `DATA` : ข้อมูลจำลองทั้งหมด (แทนด้วยผลจาก API จริง)
- `HS` : จุดที่คลิกได้ 1, 2, 4, 5, 6 (ตำแหน่งบนผัง, ชื่อ, การ์ด, endpoint ตัวอย่าง)
- ส่วน three.js : ผังอาคาร (`OUT`, `ATR`), ชั้น 2–4, หลังคา, ภายใน, หมุด, เส้นนำทาง, หุ่นคน, โหมดโฮโลแกรม
- ไลบรารีโหลดจาก CDN: three@0.147.0 (build/three.min.js, examples/js/controls/OrbitControls.js, examples/js/environments/RoomEnvironment.js)
- ฟอนต์: Anuphan (Google Fonts)

## หมายเหตุ
- ตัวเลขทั้งหมดเป็นข้อมูลจำลอง
- สัดส่วนอาคารประมาณจากภาพโดรนและผังพื้น

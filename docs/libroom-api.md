# เชื่อมสถิติจากระบบอื่น: ทดสอบและขึ้น host

บันทึก 21 ธ.ค. 2569 · ปรับ 23 ธ.ค. 2569 (ตั้งค่าในหลังบ้าน + ดูย้อนหลัง + ระบบคอมพิวเตอร์) · ไม่ใส่ค่า token ในไฟล์นี้

## ตั้ง URL และ token (แนะนำ: หลังบ้าน)

เข้า LibBoard ด้วยบัญชี admin → เมนู **ระบบ › เชื่อมต่อระบบ** → กด "แก้ไข" ที่การ์ดของระบบ

| ระบบ | URL (ไม่ต้องใส่ /api) | token |
|---|---|---|
| LibRoom | `https://liboffice.msu.ac.th/libroom` | token ที่สร้างในแท็บ admin "API token" ของ LibRoom |
| คอมพิวเตอร์ ComLib | `https://smartlib.msu.ac.th/comlibmsu` | API key ของระบบ ComLib (ส่งทาง header `X-API-Key`) |

- กดบันทึกแล้วระบบจะลองดึงข้อมูลจริงก่อน ไม่ผ่านจะไม่บันทึก และบอกสาเหตุ (เช่น 403 = token ผิด, 404 = URL ผิด)
- token เก็บเข้ารหัสในฐานข้อมูล หน้าเว็บเห็นแค่ 4 ตัวท้าย · เปลี่ยน URL ต้องใส่ token ใหม่ทุกครั้ง
- ตั้งในหลังบ้านที่เดียว ไม่ใช้ `.env` · เลือก "ดึงอัตโนมัติ" ได้ในการ์ด (ทุก 1–60 นาที หรือดึงเมื่อกดปุ่มเท่านั้น ยังไม่เลือก = 10 นาที)
- เปลี่ยน `APP_KEY` เมื่อไร ต้องใส่ token ใหม่ทุกระบบ

## ทดสอบ LibRoom ด้วย Postman

| ช่อง | ใส่ |
|---|---|
| Method | `GET` |
| URL บน host | `https://liboffice.msu.ac.th/libroom/api/stats/usage/summary` (ดูย้อนหลัง: ต่อท้าย `?month=2026-11`) |
| Authorization | Type: Bearer Token → token จากแท็บ admin "API token" ของ LibRoom |
| Headers | `Accept: application/json` |

| ผล | ความหมาย |
|---|---|
| 200 | ใช้ได้ เห็น `months`, `month_over_month`, `locations` · ถ้าใส่ `?month=2026-11` ต้องได้ `"month": "2026-11"` |
| 401 | token ไม่ตรง หรือยังไม่ได้สร้าง token |
| 404 | ยังไม่ได้อัปโหลด `routes/api.php` หรือ route ถูก cache (`php artisan optimize:clear`) |
| 422 | `month` รูปแบบผิด หรือเป็นเดือนในอนาคต |
| 500 | มักอัปโหลดไม่ครบ ดู `storage/logs/laravel.log` ของ LibRoom |

## ขั้นตอนขึ้น host ของ LibRoom (ฝั่ง libroom_2026)

1. อัปโหลด 3 ไฟล์
   - `app/Support/UsageStats.php`
   - `app/Http/Controllers/StatsApiController.php`
   - `routes/api.php`
2. `php artisan optimize:clear`
3. ทดสอบด้วย Postman ให้ได้ 200 ทั้งแบบไม่ใส่ `month` และใส่ `?month=` เดือนก่อน
4. ถ้ายังไม่ได้อัปโหลด: หน้าเดือนนี้ใช้ได้ปกติ แต่การเลือกเดือนก่อน/ปีก่อนในหน้าต่างสถิติจะขึ้น "ดึงข้อมูลช่วงที่เลือกไม่สำเร็จ" (LibBoard ตรวจแล้วว่า LibRoom ส่งเดือนไม่ตรง จึงไม่แสดงตัวเลขผิด)

## ข้อมูลไม่ขึ้น หรือไม่อัปเดต

- ดูสถานะและข้อผิดพลาดล่าสุดในหน้า "เชื่อมต่อระบบ" หรือกด "ดึงข้อมูลใหม่ตอนนี้"
- log: `storage/logs/laravel.log` ของ LibBoard ค้นคำว่า `ดึงสถิติ libroom ไม่สำเร็จ` / `ดึงสถิติ comlib ไม่สำเร็จ`
- ดึงพลาดแล้วระบบจะลองใหม่ทุก 1 นาทีเมื่อมีคนเปิดหน้าแรก
- **อย่าทดสอบกับ LibRoom ในเครื่อง** — MySQL ในเครื่องเสียหายตอนอ่านตาราง `rooms` ของ libroom (ดูบันทึกของ libroom_2026)

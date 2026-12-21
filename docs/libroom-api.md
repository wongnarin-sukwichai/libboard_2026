# เชื่อมสถิติจาก LibRoom: ทดสอบและขึ้น host

บันทึก 21 ธ.ค. 2569 · ไม่ใส่ค่า token ในไฟล์นี้ ให้ดูจาก `.env`

## ทดสอบด้วย Postman

| ช่อง | ใส่ |
|---|---|
| Method | `GET` |
| URL ในเครื่อง | `http://localhost/libroom_2026/public/api/stats/usage/summary` |
| URL บน host | `https://liboffice.msu.ac.th/libroom/api/stats/usage/summary` |
| Authorization | Type: Bearer Token → ค่า `LIBROOM_STATS_API_TOKEN` จาก `.env` ของ LibRoom ฝั่งที่ทดสอบ |
| Headers | `Accept: application/json` |

| ผล | ความหมาย |
|---|---|
| 200 | ใช้ได้ เห็น `months`, `month_over_month`, `locations` |
| 401 | token ไม่ตรง หรือยังไม่ได้ตั้ง token |
| 404 | ยังไม่ได้อัปโหลด `routes/api.php` หรือ route ถูก cache (`php artisan route:clear`) |
| 500 | มักอัปโหลดไม่ครบ 3 ไฟล์ ดู `storage/logs/laravel.log` ของ LibRoom |

## ทำไม LIBROOM_URL ไม่ต้องมี /api/...

- `.env` ของ LibBoard เก็บแค่ส่วนหน้า เช่น `https://liboffice.msu.ac.th/libroom`
- โค้ด (`app/Support/LibRoomStats.php`) เติม `/api/stats/usage/summary` ให้เอง ถ้าใส่ซ้ำใน `.env` จะได้ 404
- ไม่ใช่การซ่อน URL ความปลอดภัยมาจาก token และเซิร์ฟเวอร์ LibBoard เป็นคนดึง หน้าเว็บไม่เห็นทั้ง URL และ token

## ขั้นตอนขึ้น host

1. อัปโหลดไฟล์ของ libroom_2026 ให้ครบ 3 ไฟล์
   - `app/Support/UsageStats.php`
   - `app/Http/Controllers/StatsApiController.php`
   - `routes/api.php`
2. ถ้า host เคยใช้ `route:cache` ให้รัน `php artisan route:clear`
3. เช็กว่า `.env` ของ LibRoom บน host มี `LIBROOM_STATS_API_TOKEN`
4. ทดสอบด้วย Postman ให้ได้ 200
5. แก้ `.env` ของ LibBoard (ใช้กับ LibBoard ในเครื่องได้เลย ไม่ต้องรอขึ้น host)
   - `LIBROOM_URL=https://liboffice.msu.ac.th/libroom`
   - `LIBROOM_STATS_TOKEN=` ค่าเดียวกับข้อ 3
6. เปิดหน้าแรก LibBoard แล้วเทียบตัวเลขกับเมนูสถิติของ LibRoom (ข้อมูลเก่าไม่เกิน 10 นาทีจะยังไม่ดึงใหม่)

## ข้อมูลไม่ขึ้น หรือไม่อัปเดต

- ดู `storage/logs/laravel.log` ของ LibBoard ค้นคำว่า `ดึงสถิติ LibRoom ไม่สำเร็จ`
- ดึงพลาดแล้วระบบจะลองใหม่ทุก 1 นาทีเมื่อมีคนเปิดหน้าเว็บ
- ฐาน LibRoom ในเครื่องมีข้อมูลทดสอบแค่ ต.ค.–พ.ย. 2569 เดือนอื่นเป็น 0

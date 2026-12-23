---
name: libboard-page
description: เพิ่มหน้าใหม่หรือเมนูใหม่ในระบบหลังบ้าน LibBoard (admin/staff) หรือเพิ่ม/แก้จุดสถิติบนหน้าแรก (โมเดล 3D) รวมถึงเชื่อมข้อมูลจริงแทนข้อมูลจำลอง ใช้เมื่อผู้ใช้ขอเพิ่มหน้า เพิ่มเมนู เพิ่มจุดบนโมเดล หรือต่อ API จริง
---

# เพิ่มหน้า / เมนู / จุดสถิติ ใน LibBoard

อ่าน `CLAUDE.md` ก่อนเสมอ (ข้อตกลงกับผู้ใช้ + ธีมดำเหลือง) · ถ้ามีเรื่องที่ยังไม่ได้ตกลง (โดยเฉพาะรายละเอียดหลังบ้าน) **ถามผู้ใช้ก่อน** อย่าเดาเอง

## A. หน้าหลังบ้านใหม่

1. **Route** — `routes/web.php`
   - admin + staff: ใน `Route::prefix('admin')->middleware('role:admin,staff')`
   - admin เท่านั้น: ใน `Route::prefix('admin')->middleware('role:admin')`
   - route ที่รับไฟล์แนบใช้ `POST` (ไม่ใช่ PUT) + `forceFormData`
2. **Controller** — `app/Http/Controllers/Admin/XxxController.php`
   - ตรรกะธุรกิจ/ดึงข้อมูลไว้ใน `app/Support/*` controller แค่ validate + render
   - validation มีชื่อฟิลด์ภาษาไทย (อาร์กิวเมนต์ที่ 3 ของ `validate`)
   - redirect กลับด้วย `back()->with('success'|'error', 'ข้อความไทย')` → toast ขึ้นเอง
3. **หน้า** — `resources/js/Pages/Admin/Xxx.vue`
   - ไม่ต้องประกาศ layout (`app.js` ใส่ `AppLayout` ให้) · เริ่มด้วย `<Head title="ชื่อหน้า" />`
   - หัวหน้า: `<h1 class="text-[26px] font-bold">` + คำอธิบาย `text-[15px] text-muted` หรือป้ายดำ `rounded-2xl bg-bar px-6 py-5 text-white shadow-card`
   - การ์ด `card p-5` · ตาราง: `card overflow-hidden` > `overflow-x-auto` > `table min-w-[...]`, หัวตาราง `bg-bar text-white`
   - ปุ่ม: หลัก `btn-primary` (เหลือง ตัวดำ), รอง `btn-dark` / `btn-outline`, ไอคอนอย่างเดียว `btn-ghost h-9 px-2.5` + `aria-label`
   - ฟอร์ม: `label` + `input` + `<p class="field-error">` · `useForm` ของ Inertia · หน้าต่าง: `Components/Modal.vue` (ปิดหลังบันทึกด้วย `ref` → `modal.value.close()` เพื่อให้ fade ออก) ดูตัวอย่าง `Pages/Admin/Users.vue`
   - สลับเนื้อหาในหน้า (แท็บ ฯลฯ) ครอบด้วย `Components/FadeSwap.vue` · รายการที่เพิ่ม/ลบใช้ `<TransitionGroup name="fade">`
   - แจ้งเตือนฝั่งหน้าเว็บ: `import { notify } from '@/Components/FlashToast.vue'` → `notify('success'|'info'|'error', 'ข้อความ')`
   - ไอคอน: `<Icon name="..." />` — ชื่อใหม่ต้อง import จาก `@fortawesome/free-solid-svg-icons` (หรือ regular/brands) แล้วเพิ่มใน map ของ `Components/Icon.vue`
   - ลิงก์ดาวน์โหลด/รูป (`<a href>`, `<img src>`) ครอบ `url()` จาก `@/utils/url` · `fetch('/path')` และ `router`/`Link` ใช้ path ปกติได้
   - ต้องใช้งานได้ที่ความกว้างมือถือ · ข้อความ UI ภาษาไทย
4. **เมนู** — `config/menu.php` เพิ่ม `['label' => '...', 'href' => '/admin/...', 'icon' => '...']` ในโมดูลที่เหมาะ (`'admin_only' => true` = เห็นเฉพาะ admin)

## B. จุดสถิติใหม่บนหน้าแรก (โมเดล 3D)

1. ข้อมูล: เพิ่มเมธอดใน `app/Support/DashboardData.php` และใส่ใน `current()`
2. `resources/js/dashboard/hotspots.js`: เพิ่ม key ใน `HS` (n, floor, uv, title, sub, img, api, tiles, chart, extra, acts) และสีใน `KC` · ถ้าควรอยู่ในแถบบนเพิ่มใน `kpis()`
3. `resources/js/dashboard/buildingScene.js`: วัตถุของจุดต้องผ่าน `own(obj, 'key')` (คลิก/ไฮไลต์ได้), สีโฮโลแกรมใน `HOTC`, เส้นนำทางใน `routePts()`
4. **ห้ามอัปเกรด three.js** (ล็อก 0.147.0)
5. ป้าย `n` = ชั้น + ตัวอักษรเรียงตามจุดที่กดได้ของชั้นนั้น (2A, 2B, 2C…) — ถามผู้ใช้ก่อนว่าจะต่อท้ายหรือเรียงใหม่
6. จุดที่เป็นข้อมูลภายใน: ใส่ `locked: '/url-ตรวจ-pin'` แทน tiles/chart → กดแล้วเปิด `PinModal` (ตัวอย่าง: `secretary` + `SecretaryPinController`)
7. ไม่ใช่ทุกห้องต้องกดได้: ห้อง/มุมที่ยังไม่มีสถิติวาดเป็นวัตถุธรรมดา (ไม่ `own`) — ถามผู้ใช้ทุกครั้ง

### เก็บรายละเอียดชั้นใหม่ (ผู้ใช้ส่งผัง + รูป)
- ผังเก็บ `resources/plans/floorN.png` · รูปเก็บ `public/img/dashboard/floorN/<ตัวอักษรในผัง>-<ชื่อ>.jpg` ทุกรูป
- หาสูตรแปลงพิกัดผัง → uv ของโมเดล (ชั้น 2: `u=(x-90)/550, v=(y-20)/550`) แล้วจดใน CLAUDE.md พร้อมตารางเทียบตัวอักษรในผัง ↔ ป้ายหมุด
- ถามก่อน: จุดไหนกดได้, แผงแสดงอะไร, ปรับโมเดลแค่ไหน

## C. เชื่อมข้อมูลจริงแทนข้อมูลจำลอง

- **ระบบที่มี API + token:** ใช้ `App\Support\Sources` (เพิ่มใน `LIST` + คลาส `XxxStats` ที่มี `static fetch(?month, ?url, ?token)`, `dashboard()`, `history()` แบบ `ComLibStats`) → URL/token ตั้งในหลังบ้าน "เชื่อมต่อระบบ" ได้เอง · ตัดข้อมูลรายบุคคลทิ้งใน `fetch()` ก่อนเก็บ · เทสต์ด้วย `Http::fake` ห้ามใช้ข้อมูลส่วนบุคคลจริง
- แก้เฉพาะเมธอดของระบบนั้นใน `DashboardData` ให้คืนโครงเดิม (คีย์/ชนิดเดิม, รายชั่วโมง 13 ช่อง 08–20 น.) หน้าเว็บไม่ต้องแก้
- เรียก API ภายนอกด้วย `Http::timeout(5)` + `Cache::remember(...)` สั้น ๆ (หน้าเว็บดึงทุก 10 วินาทีต่อเครื่อง) และ fallback เมื่อ API ล่ม
- เมื่อทุกระบบเป็นข้อมูลจริงแล้ว ตั้ง `'mock' => false` (ข้อความ "ข้อมูลจำลอง" บนหน้าเว็บจะหายเอง) และลบ `jitter()`

## D. ตรวจงาน

- เขียน feature test ใน `tests/Feature/` (`User::factory()->admin()` / `->staff()` / `->inactive()`, `assertInertia` สำหรับ props)
- `php artisan test` และ `npm run build` ต้องผ่าน
- เปิดผ่าน Apache `http://localhost/libboard_new/public/...` (เข้าเร็วด้วย `/dev/login/admin` บน local) ให้ได้ 200
- ถ้าแก้หน้าตา ลองถ่ายภาพด้วย Edge headless (วิธีใน CLAUDE.md) แล้วดูภาพก่อนรายงาน
- อัปเดตตาราง "สถานะล่าสุด" และหมวดที่เกี่ยวข้องใน `CLAUDE.md`

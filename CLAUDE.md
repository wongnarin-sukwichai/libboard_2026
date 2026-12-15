# LibBoard — แดชบอร์ดสถิติการใช้บริการ สำนักวิทยบริการ

แดชบอร์ดสถิติแบบครบวงจรของสำนักวิทยบริการ มหาวิทยาลัยมหาสารคาม: หน้าแรกสาธารณะเป็นโมเดลอาคาร 3D คลิกดูสถิติแต่ละจุด + ระบบหลังบ้าน (admin/staff)
เขียนใหม่ทั้งหมด — โปรเจกต์ `c:\xampp\htdocs\libboard` (Laravel 10) **ไม่เกี่ยว** ไม่ต้องเปิดดู
ผู้ใช้สื่อสารภาษาไทย · **ทุกการตัดสินใจคุยกันก่อนลงมือ** (ผู้ใช้ไม่ชอบให้ทำไปก่อนแล้วค่อยบอก) · แม่แบบเทคนิคคือ `c:\xampp\htdocs\libwork`

## สถานะล่าสุด (อัปเดต 2026-12-15)

| ส่วน | สถานะ | หมายเหตุ |
|---|---|---|
| โครงโปรเจกต์ | ✅ | Laravel 12 + Inertia v3 + Vue 3 + Vite 7 + Tailwind v4 + Font Awesome 7 (free) + three.js 0.147 |
| หน้าแรก (ย้ายจากต้นแบบ) | ✅ | โมเดล 3D ครบ: หมุด 5 จุด, เลือกชั้น, เส้นนำทาง, หุ่นคน, โฮโลแกรม, การ์ดสีเข้ม, Kiosk, กราฟรายชั่วโมง, ส่วนรูปแบบ API · **ข้อมูลยังเป็นข้อมูลจำลอง** |
| Login | ✅ | modal มุมขวาบน · Google (เฉพาะอีเมลที่ admin เพิ่ม) + รหัสผ่านสำรอง · URL จำลอง `/dev/login/admin|staff` |
| หลังบ้าน | 🟡 โครงเท่านั้น | layout + หน้า "ภาพรวม" (placeholder) + หน้า "ผู้ใช้งาน" (admin) · **รายละเอียดหลังบ้านผู้ใช้จะมาคุยทีหลัง — อย่าเดาเพิ่มเอง** |
| ข้อมูลจริง (API) | ⬜ | แทนที่เมธอดใน `app/Support/DashboardData.php` ทีละระบบ (ประตู, ยืม–คืน, ที่นั่ง, LibRoom, ห้องอบรม) |

- เทสต์ 15 ข้อผ่าน (`php artisan test`) · `npm run build` ผ่าน · git init แล้ว ยังไม่ commit (commit/push เมื่อผู้ใช้สั่งเท่านั้น)
- ดูด้วยตาแล้ว (headless Edge): หน้าแรกโหมดปกติ · ยังไม่ได้ดู: โฮโลแกรม, การ์ดสีเข้ม, kiosk, มือถือ, หน้าหลังบ้าน → ให้ผู้ใช้เปิดดูแล้วแจ้ง
- **ทำต่อครั้งหน้า (ผู้ใช้กำหนด 2026-12-15):** เก็บรายละเอียดแต่ละชั้นของอาคาร และอาจเพิ่มจุดให้กดได้บนโมเดล (ใช้ skill `libboard-page` ส่วนเพิ่มจุด) — ถามรายละเอียดก่อนลงมือ · ต่อจากนั้น: ระบบหลังบ้าน, สิทธิ์บัญชีกลางดูรายงาน, แหล่งข้อมูลจริงแต่ละจุด

### ก่อนใช้จริง / ขึ้น host
- ใส่ `GOOGLE_CLIENT_ID/SECRET` ใน .env (callback `{APP_URL}/auth/google/callback`) · `GOOGLE_ALLOWED_DOMAIN=msu.ac.th`
- **ลบทางลัดทดสอบ** (ค้นคำว่า `DEV ONLY`): `app/Http/Controllers/DevLoginController.php`, route `/dev/login/{role}` ใน `routes/web.php`, `dev_login` ใน `HandleInertiaRequests`, บล็อกปุ่มใน `Layouts/PublicLayout.vue` · ถ้าเคยกด staff ตอนไม่มี staff จะมีบัญชี `staff@libboard.test` ต้องลบด้วย
- ลบโฟลเดอร์ `public/ref` (ต้นแบบ + ฟอนต์ต้นฉบับ ผู้ใช้สั่งให้เก็บไว้จนเสร็จโปรเจกต์) และ `msu-library-dashboard.zip` ที่ root
- `APP_ENV=production`, `APP_DEBUG=false` · **คง `LOGIN_PASSWORD=true`** (ผู้ใช้ต้องการ login ด้วยอีเมล+รหัสผ่านไว้ใช้บัญชีกลางเข้าดูรายงาน)

## ข้อตกลงกับผู้ใช้ (อย่ารื้อใหม่ ถ้าจะเปลี่ยนให้ถามก่อน)
- **หน้าแรก** = ต้นแบบ `public/ref/msu-library-dashboard/index.html` ย้ายเข้า Vue ครบทุกฟีเจอร์ หน้าตาต้องเหมือนต้นแบบ
- **Login:** modal (`Components/LoginModal.vue`) เปิดจากปุ่ม "เข้าสู่ระบบ" มุมขวาบนของแถบหัว · `/login` = หน้าแรก + เปิด modal (`openLogin`) · Google เข้าได้เฉพาะอีเมลที่ admin เพิ่มไว้ (ไม่สมัครเอง) · **login ด้วยอีเมล + รหัสผ่านต้องคงไว้ถาวร** (ผู้ใช้ตกลง 2026-12-15: เผื่อใช้บัญชีกลางเข้าดูรายงาน) คุมด้วย `LOGIN_PASSWORD` ค่าเริ่มต้น true ห้ามปิด/ถอดโดยไม่ถาม · บัญชีที่จะเข้าด้วยรหัสผ่านต้องตั้งรหัสในหน้าผู้ใช้งาน
- **Role:** `admin` (ทุกอย่าง + จัดการผู้ใช้), `staff` (หลังบ้านทั่วไป ไม่มีหน้าผู้ใช้งาน) · หลัง login ไป `/admin`
- **Seeder:** admin `wongnarin.s@msu.ac.th` / `w123` (ชื่อในระบบ "Wongnarin S." แก้ได้ในหน้าผู้ใช้งาน) · seeder รันซ้ำได้ (updateOrCreate)
- **URL จำลองเข้าระบบ (local เท่านั้น):** `http://localhost/libboard_new/public/dev/login/admin` และ `.../dev/login/staff` (GET พิมพ์ใน address bar ได้) + ปุ่ม admin/staff กรอบประบนแถบหัว
- **ทุกเหตุการณ์มี fade:** เปลี่ยนหน้า (`router.on('navigate')` ใน app.js, เป้าหมาย `[data-page-content]`), modal (`Components/Modal.vue` fade + เลื่อนขึ้น), แผงสถิติ/หัวข้อโมเดล (`<Transition name="fade">`), ในหน้าเดียวกันใช้ `Components/FadeSwap.vue` · เคารพ prefers-reduced-motion
- **Toast:** `Components/FlashToast.vue` มาตรฐานเดียวกับทุกโปรเจกต์ (~/.claude/CLAUDE.md) มุมขวาบน ซ้อน 4 อัน แถบนับถอยหลัง สำเร็จ 4 วิ / ผิดพลาด 6 วิ · server ส่ง `->with('success'|'error', ...)` · ฝั่งหน้าเว็บเรียก `notify(type, text)` (export จาก FlashToast.vue) · **เพิ่มประเภท `info` (แจ้งให้ทราบ, ไอคอนเหลือง)** สำหรับเหตุการณ์ฝั่งหน้าเว็บเช่นกดปุ่มที่ยังไม่มีระบบจริง

## ธีมและหน้าตา (ตามต้นแบบ: ดำ + เหลือง)
- ฟอนต์ **Mornamchi** (Light 300 / Regular 400 / Bold 700) เก็บที่ `resources/fonts/*.woff2|woff` ประกาศ `@font-face` ต้น `resources/css/app.css` (ช่วงน้ำหนัก: 500 → Regular, 600–900 → Bold) · ต้นฉบับอยู่ `public/ref/fonts`
- สี (`@theme` ใน app.css): แถบหัว `bar #111110` + เส้นล่างเหลือง 3px, `gold-500 #ffc40c` จุดเน้น/ปุ่มหลัก (ตัวอักษรบนเหลืองเป็นดำเสมอ), `ink #16150f`, `muted #6f695c`, พื้น `page #f7f5ef`, `soft #f6f2e6`, `brick #c4643a`, สถานะ `ok/warn/bad`
- คลาสส่วนกลาง (`@utility`): `card`, `input`, `label`, `btn`, `btn-primary` (เหลือง), `btn-dark` (ดำ), `btn-outline`, `btn-ghost`, `pill`, `field-error`
- ไอคอน: **Font Awesome Free** ผ่าน `Components/Icon.vue` (`<Icon name="users" />`) — เพิ่มไอคอนใหม่ต้อง import + ใส่ใน map ของไฟล์นั้น (tree-shaking) · โลโก้ Google ในปุ่ม login เป็น SVG สี
- หลังบ้าน (`Layouts/AppLayout.vue`): แถบหัวดำเส้นเหลือง + sidebar ขาว เมนูที่เลือกพื้นเหลืองตัวดำ · ตารางหัว `bg-bar text-white` ใน `card overflow-hidden` + `overflow-x-auto`
- หน้าแรกใช้ CSS ของต้นแบบ (`resources/css/dashboard.css`) ทุกกฎอยู่ใต้ `.dash` หรือคลาสบน body (`dash-body`, `dash-dark`, `dash-holo`, `dash-kiosk`) ที่ `Pages/Home.vue` ใส่ตอน mount และถอดตอน unmount → ไม่รั่วไปหน้าอื่น

## Stack และคำสั่ง
- PHP 8.2.4 (XAMPP, ไม่มี ext-intl) · MariaDB 10.4 ฐาน `libboard_new_db` (root ไม่มีรหัส) · Socialite
- เปิดผ่าน Apache: http://localhost/libboard_new/public (`APP_URL` เดียวกัน) หรือ `php artisan serve` + `npm run dev`
- `npm run build` ทุกครั้งหลังแก้หน้าเว็บ · `php artisan test` (sqlite in-memory, `APP_URL=http://localhost` ใน phpunit.xml)
- ฐานใหม่: `php artisan migrate:fresh --seed`
- ดูหน้าตาโดยไม่มีเบราว์เซอร์: Edge headless `--headless=new --enable-unsafe-swiftshader --virtual-time-budget=4000 --screenshot=...` (หน้าแรกมี rAF วนตลอด **ไม่เสถียร**: ครั้งแรกได้ภาพใน ~2 นาที ครั้งต่อมาค้างไม่ได้ภาพ ต้องใช้ `--user-data-dir` แยกแล้วปิดโปรเซสเอง ถ้าไม่ได้ภาพให้ขอผู้ใช้เปิดดูแทน)

## โครงสร้าง
- หน้า: `resources/js/Pages/*` (โหลดแยกไฟล์ต่อหน้า — three.js อยู่เฉพาะ chunk ของ Home) · layout กำหนดใน `app.js`: `Home` → `PublicLayout`, ที่เหลือ → `AppLayout`
- `PublicLayout` มีจุดวางปุ่มของหน้า `#header-tools` (หน้าใช้ `<Teleport defer to="#header-tools">`) · ปุ่ม login ใส่คลาส `login-btn` (ซ่อนในโหมด kiosk)
- Sub-path: `<meta name="base-path">` + `resources/js/utils/url.js`; `app.js` เติม prefix ให้ Inertia request และ `fetch()` · `<a href>` ธรรมดาและ `<img src>` ต้องครอบ `url()`
- เมนูหลังบ้าน: `config/menu.php` (โมดูล → items, `admin_only`) กรองใน `HandleInertiaRequests::menu()` · สิทธิ์ route: `role:admin,staff` / `role:admin` (`EnsureRole`) · บัญชีถูกระงับ → `SignOutInactive` ออกจากระบบทันที
- Auth: `Auth/LoginController` (รหัสผ่าน, rate limit 5 ครั้ง/นาที), `Auth/GoogleController` (เช็กโดเมน + มีอีเมลในระบบ + is_active), `DevLoginController` [DEV ONLY]
- ผู้ใช้: `Admin/UserController` + `Pages/Admin/Users.vue` (เพิ่ม/แก้/ระงับ, อีเมลเก็บตัวเล็ก, รหัสผ่านว่าง = ไม่เปลี่ยน, ห้ามลดสิทธิ์/ระงับตัวเอง)

### หน้าแรก (แดชบอร์ด 3D)
- ข้อมูล: `app/Support/DashboardData.php` (โครง JSON = `DATA` ของต้นแบบ: gate, circulation, seating, rooms, lab + `mock`, `updated_at`) → Inertia prop `dashboard` และ `GET /data/dashboard` ที่หน้าเว็บดึงซ้ำทุก `pollSeconds` (10 วิ, ข้ามเมื่อแท็บซ่อน) · ค่ารายชั่วโมง 08–20 น. = 13 ช่อง · ห้องเรียนรู้ 12 ห้องเรียงตามผัง C1..A4 (`status` use|soon|free)
- `resources/js/dashboard/`:
  - `hotspots.js` — จุดคลิกได้ `HS` (ลำดับเลข 1,2,4,5,6 ตามต้นแบบ, ชั้น, uv บนผัง, การ์ด/กราฟ/ส่วนเสริม/ปุ่ม), สี `KC`, `kpis()` แถบบน, `fmt()`
  - `buildingScene.js` — three.js ทั้งหมด (อาคาร, ชั้น, หลังคา, ภายใน, หมุด, เส้นนำทาง, หุ่นคน, โฮโลแกรม) API: `setView`, `setSelected`, `setHolo`, `applyRooms`, `setAutoRotate`, `resize`, `dispose` · state เลือกจุด/ชั้นเป็นของ Vue (`Home.vue`) แล้วสั่ง scene
  - `StatsPanel.vue` (แผงขวา), `HourlyChart.vue` (SVG กราฟรายชั่วโมง, แท่งชั่วโมงปัจจุบันสีทอง)
- **three.js ล็อก `0.147.0`** (ตรงกับต้นแบบ) — รุ่นใหม่เปลี่ยน color management/แสง (`outputEncoding`, `legacyMode` ถูกถอด) โมเดลจะเพี้ยน ห้ามอัปเกรดถ้าไม่ได้ทดสอบด้วยตา
- ป้ายชื่อห้องวาดลง canvas ด้วยฟอนต์ Mornamchi Bold — Home รอ `document.fonts.load` (≤ 2.5 วิ) ก่อนสร้าง scene
- localStorage: `libdash-dark`, `libdash-holo` · Kiosk = `#kiosk` ท้าย URL (ไม่มีการใช้งาน 90 วิ → รีเซ็ต + หมุนเอง)
- เพิ่มจุดใหม่บนโมเดล: เพิ่มใน `HS` + `KC` (hotspots.js), วัตถุใน scene ต้อง `own(obj, key)` และเส้นทางใน `routePts()` (buildingScene.js), ข้อมูลใน `DashboardData`

## กับดักที่เจอแล้ว
- PowerShell 5.1 `Set-Content -Encoding utf8` ใส่ BOM → `.env` อ่านคีย์แรกผิด ใช้ `[IO.File]::WriteAllText(..., UTF8Encoding($false))`
- CSS ต้นแบบ `.kpi span{display:block}` ไปโดน `<span class="up">` ใน `<em>` ด้วย → ใช้ `.kpi > span`
- Tailwind v4: `@utility` แทน `@layer components` ถ้าจะ `@apply` ต่อกัน
- Faker: ห้าม `safeEmail()`/`userName()` (ต้องมี intl) — factory ใช้ `user{n}@msu.ac.th`

## เพิ่มหน้าใหม่ / เมนูหลังบ้าน
ใช้ skill `libboard-page` (`.claude/skills/libboard-page/SKILL.md`)

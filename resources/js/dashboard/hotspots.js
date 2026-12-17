// จุดที่คลิกได้บนโมเดล (HS ในต้นแบบ) — ตำแหน่งบนผัง (uv), ชั้น, ชื่อ, รูป, endpoint, การ์ด/กราฟ/ส่วนเสริมของแผงสถิติ
// ทุกฟังก์ชันรับ D = ข้อมูลจาก server (App\Support\DashboardData) · เพิ่มจุดใหม่: เพิ่ม key ที่นี่ + KC (สี)
// + ตำแหน่ง/วัตถุใน buildingScene.js (own(..., key)) + routePts() ถ้าต้องการเส้นนำทาง

export const fmt = (v, d = 0) => Number(v).toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
export const HOURS = ['08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20'];
export const nowIdx = () => Math.max(0, Math.min(12, new Date().getHours() - 8));

export const inside = (D) => Object.values(D.gate.by_floor).reduce((a, b) => a + b, 0);
export const roomsUse = (D) => D.rooms.list.filter((r) => r[1] === 'use').length;
export const boothsUse = (D) => D.booths.list.filter((r) => r[1] === 'use').length;
const peakHour = (arr) => {
    const i = arr.indexOf(Math.max(...arr));
    return { hour: `${HOURS[i]}:00`, value: arr[i] };
};
const floorRows = (D) => Object.entries(D.gate.by_floor).map(([k, v]) => [`ชั้น ${k}`, v]);

/** สีประจำจุด (โหมดโฮโลแกรม) */
export const KC = { gate: '#38d6ff', counter: '#ffd34d', secretary: '#ff9a6b', isan: '#ff6bc1', booths: '#4dff9a', nap: '#c6f06b', carrels: '#ffb86b', complab: '#5ee0c8', rooms: '#8c9bff', lab: '#d08bff' };

/**
 * tiles(D)  → [[ชื่อ, ค่า, หน่วย, หมายเหตุสีเขียว]]
 * chart     → [หัวข้อ, (D) => ค่ารายชั่วโมง 13 ช่อง, หน่วยใน tooltip]
 * extra(D)  → บล็อกเพิ่มเติม: {type:'bars', title, rows:[[ชื่อ,ค่า]], unit} | {type:'list', title, items:[[ซ้าย,ขวา]]} | {type:'rooms', list}
 * acts      → ปุ่มท้ายแผง (ยังไม่มีระบบจริง: กดแล้วขึ้น toast แจ้งให้ทราบ)
 * locked    → URL ตรวจ PIN: กดจุดนี้แล้วเปิด modal แป้นตัวเลข (Components/PinModal.vue) แทนแผงสถิติ ไม่ต้องมี tiles/chart
 *
 * ป้ายหมุด n = ชั้น + ตัวอักษรเรียงตามจุดที่กดได้ (2A, 2B, 2C…) — ไม่ใช่ตัวอักษรในผังที่ผู้ใช้ส่งมา
 * เทียบผังชั้น 2 (resources/plans/floor2.png): จุด B = 2A ประตู · E = 2B เคาน์เตอร์ · G = 2C เลขานุการ · H = 2D ศูนย์อีสานฯ
 * เทียบผังชั้น 3 (resources/plans/floor3.png): จุด B (ROOM 03–07) + C (ROOM 01–02) = 3A ห้องย่อย · D = 3B Nap Zone · F = 3C ห้องคอมพิวเตอร์
 * เทียบผังชั้น 4 (resources/plans/floor4.png): D ห้องอบรมคอมพิวเตอร์ A412 = 4A · B/C ห้องเรียนรู้ A·B·C (21 ห้อง) = 4B · จุด A ห้องอ่านเดี่ยวหน้าห้องเรียนรู้ = 4C (ผู้ใช้สลับ 4A↔4C)
 */
export const HS = {
    gate: {
        n: '2A', floor: 2, uv: [0.593, 0.595],
        title: 'ประตูทางเข้า–ออก', sub: 'ชั้น 2 · ระบบประตูอัตโนมัติ',
        img: '/img/dashboard/floor2/b-gate.jpg', api: 'GET /api/gate/summary?date=today',
        tiles: (D) => {
            const p = peakHour(D.gate.hourly);
            return [
                ['เข้าวันนี้', fmt(D.gate.in_today), 'คน', `+${D.gate.vs_yesterday_pct}% จากเมื่อวาน`],
                ['อยู่ในอาคารตอนนี้', fmt(inside(D)), 'คน', ''],
                ['ช่วงหนาแน่นสุด', p.hour, '', `${fmt(p.value)} คน/ชม.`],
            ];
        },
        chart: ['ผู้เข้าใช้ต่อชั่วโมง (คน)', (D) => D.gate.hourly, ' คน'],
        extra: (D) => [
            { type: 'bars', title: 'ประเภทผู้ใช้วันนี้', rows: Object.entries(D.gate.by_type), unit: 'คน' },
            { type: 'bars', title: 'คนในแต่ละชั้นตอนนี้', rows: floorRows(D), unit: 'คน' },
        ],
        acts: ['ดูสถิติย้อนหลัง', 'ส่งออก CSV'],
    },
    counter: {
        n: '2B', floor: 2, uv: [0.6, 0.47],
        title: 'เคาน์เตอร์บริการยืม–คืน', sub: 'ชั้น 2 · ระบบห้องสมุดอัตโนมัติ',
        img: '/img/dashboard/floor2/e-counter.jpg', api: 'GET /api/circulation/summary?date=today',
        tiles: (D) => [
            ['ยืมวันนี้', fmt(D.circulation.borrow), 'เล่ม', ''],
            ['คืนวันนี้', fmt(D.circulation.return), 'เล่ม', ''],
            ['คิวรอตอนนี้', fmt(D.circulation.queue_now), 'คิว', ''],
        ],
        chart: ['รายการยืม–คืนต่อชั่วโมง', (D) => D.circulation.hourly, ' รายการ'],
        extra: (D) => [
            { type: 'list', title: 'อื่น ๆ วันนี้', items: [['สมัครสมาชิกใหม่', `${D.circulation.new_members} คน`], ['ค่าปรับที่รับ', `${fmt(D.circulation.fines_baht)} บาท`]] },
            { type: 'list', title: 'หนังสือที่ถูกยืมมากสุด', items: D.circulation.top.map((t, i) => [`${i + 1}. ${t}`, '']) },
        ],
        acts: ['เปิดระบบยืม–คืน', 'ดูรายงานรายเดือน'],
    },
    secretary: {
        n: '2C', floor: 2, uv: [0.08, 0.44],
        title: 'สำนักงานเลขานุการ', sub: 'ชั้น 2 · ข้อมูลภายใน ต้องใส่ PIN',
        img: '/img/dashboard/floor2/g-secretary.jpg', locked: '/secretary/pin',
    },
    isan: {
        n: '2D', floor: 2, uv: [0.3, 0.08],
        title: 'ศูนย์สารนิเทศอีสานสิรินธร', sub: 'ชั้น 2 · ข้อมูลท้องถิ่นอีสาน',
        img: '/img/dashboard/floor2/h-isan.jpg', api: 'GET /api/isan/summary?date=today',
        tiles: (D) => [
            ['ผู้เข้าใช้วันนี้', fmt(D.isan.visitors_today), 'คน', ''],
            ['อยู่ในศูนย์ตอนนี้', fmt(D.isan.inside_now), 'คน', ''],
            ['ใช้ทรัพยากรวันนี้', fmt(D.isan.items_used), 'รายการ', ''],
        ],
        chart: ['ผู้เข้าใช้ต่อชั่วโมง (คน)', (D) => D.isan.hourly, ' คน'],
        extra: (D) => [
            { type: 'bars', title: 'ประเภทผู้ใช้วันนี้', rows: Object.entries(D.isan.by_type), unit: 'คน' },
            { type: 'list', title: 'หมวดที่ถูกใช้มากสุด', items: D.isan.top.map((t, i) => [`${i + 1}. ${t}`, '']) },
        ],
        acts: ['ดูสถิติย้อนหลัง'],
    },
    booths: {
        n: '3A', floor: 3, uv: [0.686, 0.475],
        title: 'ห้องย่อย ROOM 01–07', sub: 'ชั้น 3 · ห้องศึกษาเดี่ยว/กลุ่มเล็ก 7 ห้อง',
        img: '/img/dashboard/floor3/b-rooms-03-07.jpg', api: 'GET /api/booths/status',
        tiles: (D) => [
            ['ใช้อยู่ตอนนี้', boothsUse(D), `/ ${D.booths.list.length}`, ''],
            ['การใช้วันนี้', D.booths.uses_today, 'ครั้ง', ''],
            ['เวลาใช้เฉลี่ย', D.booths.avg_minutes, 'นาที', ''],
        ],
        chart: ['ห้องที่ใช้งานรายชั่วโมง', (D) => D.booths.hourly_in_use, ' ห้อง'],
        extra: (D) => [{ type: 'rooms', title: 'สถานะห้องตอนนี้', list: D.booths.list }],
        acts: ['ดูการใช้งานย้อนหลัง'],
    },
    nap: {
        n: '3B', floor: 3, uv: [0.851, 0.416],
        title: 'Nap Zone', sub: 'ชั้น 3 · มุมพักผ่อนริมหน้าต่าง (ANAP)',
        img: '/img/dashboard/floor3/d-anap.jpg', api: 'GET /api/nap/summary?date=today',
        tiles: (D) => [
            ['เตียงใช้อยู่ตอนนี้', D.nap.in_use, `/ ${D.nap.beds}`, ''],
            ['ผู้ใช้วันนี้', fmt(D.nap.users_today), 'คน', ''],
            ['เวลาใช้เฉลี่ย', D.nap.avg_minutes, 'นาที', ''],
        ],
        chart: ['เตียงที่ใช้งานรายชั่วโมง', (D) => D.nap.hourly_in_use, ' เตียง'],
        extra: (D) => [{ type: 'bars', title: 'ประเภทผู้ใช้วันนี้', rows: Object.entries(D.nap.by_type), unit: 'คน' }],
        acts: ['ดูสถิติย้อนหลัง'],
    },
    complab: {
        n: '3C', floor: 3, uv: [0.09, 0.66],
        title: 'ห้องคอมพิวเตอร์', sub: 'ชั้น 3 · คอมพิวเตอร์บริการสืบค้น',
        img: '/img/dashboard/floor3/f-computer-lab.jpg', api: 'GET /api/complab/summary?date=today',
        tiles: (D) => [
            ['เครื่องใช้งานอยู่', D.complab.in_use, `/ ${D.complab.pcs}`, ''],
            ['ผู้ใช้วันนี้', fmt(D.complab.users_today), 'คน', ''],
            ['เวลาใช้เฉลี่ย', D.complab.avg_minutes, 'นาที', ''],
        ],
        chart: ['เครื่องที่ใช้งานรายชั่วโมง', (D) => D.complab.hourly_in_use, ' เครื่อง'],
        extra: (D) => [{ type: 'bars', title: 'การใช้งานวันนี้', rows: D.complab.by_use, unit: 'ครั้ง' }],
        acts: ['ดูสถิติย้อนหลัง'],
    },
    carrels: {
        n: '4C', floor: 4, uv: [0.215, 0.43],
        title: 'ห้องอ่านเดี่ยว (Carrel)', sub: 'ชั้น 4 · ทางเดินหน้าห้องเรียนรู้',
        img: '/img/dashboard/floor4/a-carrels.jpg', api: 'GET /api/carrels/summary?date=today',
        tiles: (D) => [
            ['ใช้อยู่ตอนนี้', D.carrels.in_use, `/ ${D.carrels.seats}`, ''],
            ['ผู้ใช้วันนี้', fmt(D.carrels.users_today), 'คน', ''],
            ['เวลาใช้เฉลี่ย', D.carrels.avg_minutes, 'นาที', ''],
        ],
        chart: ['ห้องที่ใช้งานรายชั่วโมง', (D) => D.carrels.hourly_in_use, ' ห้อง'],
        extra: (D) => [{ type: 'bars', title: 'ประเภทผู้ใช้วันนี้', rows: Object.entries(D.carrels.by_type), unit: 'คน' }],
        acts: ['ดูสถิติย้อนหลัง'],
    },
    rooms: {
        n: '4B', floor: 4, uv: [0.1, 0.46],
        title: 'ห้องเรียนรู้ A · B · C', sub: 'ชั้น 4 · ระบบจองห้อง LibRoom · 21 ห้อง',
        img: '/img/dashboard/floor4/b-learning-rooms.jpg', api: 'GET /api/libroom/rooms/status',
        tiles: (D) => [
            ['ใช้อยู่ตอนนี้', roomsUse(D), `/ ${D.rooms.list.length}`, ''],
            ['การจองวันนี้', D.rooms.bookings_today, 'ครั้ง', ''],
            ['ไม่มาตามนัด', D.rooms.no_show, 'ครั้ง', ''],
        ],
        chart: ['ห้องที่ใช้งานรายชั่วโมง', (D) => D.rooms.hourly_in_use, ' ห้อง'],
        extra: (D) => [{ type: 'rooms', title: 'สถานะห้องตอนนี้', list: D.rooms.list }],
        acts: ['เปิดระบบจองห้อง LibRoom', 'ดูการจองทั้งหมด'],
    },
    lab: {
        n: '4A', floor: 4, uv: [0.415, 0.678],
        title: 'ห้องอบรมคอมพิวเตอร์ A412', sub: 'ชั้น 4 · ระบบจัดการเครื่องและตารางอบรม',
        img: '/img/dashboard/floor4/c-a412.jpg', api: 'GET /api/lab/summary?date=today',
        tiles: (D) => [
            ['เครื่องใช้งานอยู่', D.lab.in_use, `/ ${D.lab.pcs}`, ''],
            ['ผู้เข้าอบรมวันนี้', D.lab.trainees_today, 'คน', ''],
            ['คลาสวันนี้', D.lab.classes.length, 'คลาส', ''],
        ],
        chart: ['เครื่องที่ใช้งานรายชั่วโมง', (D) => D.lab.hourly_in_use, ' เครื่อง'],
        extra: (D) => [{ type: 'list', title: 'ตารางอบรมวันนี้', items: D.lab.classes.map((c) => [`${c[0]} · ${c[1]}`, c[2]]) }],
        acts: ['ดูตารางอบรมทั้งเดือน', 'จองห้องอบรม'],
    },
};

/** แถบ KPI บนสุด [key ของจุด, ชื่อ, ค่า, คำอธิบาย (HTML สั้น)] */
export const kpis = (D) => [
    ['gate', 'ผู้เข้าใช้วันนี้', fmt(D.gate.in_today), `<span class="up">+${D.gate.vs_yesterday_pct}%</span> จากเมื่อวาน`],
    ['gate', 'อยู่ในอาคารตอนนี้', fmt(inside(D)), 'คน · 3 ชั้น'],
    ['counter', 'ยืม–คืนวันนี้', fmt(D.circulation.borrow + D.circulation.return), `ยืม ${D.circulation.borrow} · คืน ${D.circulation.return}`],
    ['booths', 'ห้องย่อยชั้น 3', `${boothsUse(D)}/${D.booths.list.length}`, 'กำลังใช้งาน'],
    ['rooms', 'ห้องเรียนรู้', `${roomsUse(D)}/${D.rooms.list.length}`, 'กำลังใช้งาน'],
    ['lab', 'คอมพิวเตอร์ห้องอบรม', `${D.lab.in_use}/${D.lab.pcs}`, 'เครื่องที่ใช้อยู่'],
];

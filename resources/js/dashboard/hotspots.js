// จุดที่คลิกได้บนโมเดล (HS ในต้นแบบ) — ตำแหน่งบนผัง (uv), ชั้น, ชื่อ, รูป, endpoint, การ์ด/กราฟ/ส่วนเสริมของแผงสถิติ
// ทุกฟังก์ชันรับ D = ข้อมูลจาก server (App\Support\DashboardData) · เพิ่มจุดใหม่: เพิ่ม key ที่นี่ + KC (สี)
// + ตำแหน่ง/วัตถุใน buildingScene.js (own(..., key)) + routePts() ถ้าต้องการเส้นนำทาง

export const fmt = (v, d = 0) => Number(v).toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
export const HOURS = ['08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20'];
export const nowIdx = () => Math.max(0, Math.min(12, new Date().getHours() - 8));

export const inside = (D) => Object.values(D.gate.by_floor).reduce((a, b) => a + b, 0);
export const roomsUse = (D) => D.rooms.list.filter((r) => r[1] === 'use').length;
export const seatPct = (D) => Math.round((D.gate.by_floor['3'] / D.seating.seats) * 100);
const peakHour = (arr) => {
    const i = arr.indexOf(Math.max(...arr));
    return { hour: `${HOURS[i]}:00`, value: arr[i] };
};
const floorRows = (D) => Object.entries(D.gate.by_floor).map(([k, v]) => [`ชั้น ${k}`, v]);

/** สีประจำจุด (โหมดโฮโลแกรม) */
export const KC = { gate: '#38d6ff', counter: '#ffd34d', seat: '#4dff9a', rooms: '#8c9bff', lab: '#d08bff' };

/**
 * tiles(D)  → [[ชื่อ, ค่า, หน่วย, หมายเหตุสีเขียว]]
 * chart     → [หัวข้อ, (D) => ค่ารายชั่วโมง 13 ช่อง, หน่วยใน tooltip]
 * extra(D)  → บล็อกเพิ่มเติม: {type:'bars', title, rows:[[ชื่อ,ค่า]], unit} | {type:'list', title, items:[[ซ้าย,ขวา]]} | {type:'rooms', list}
 * acts      → ปุ่มท้ายแผง (ยังไม่มีระบบจริง: กดแล้วขึ้น toast แจ้งให้ทราบ)
 */
export const HS = {
    gate: {
        n: 1, floor: 2, uv: [0.61, 0.63],
        title: 'ประตูทางเข้า–ออก', sub: 'ชั้น 2 · ระบบประตูอัตโนมัติ',
        img: '/img/dashboard/gate.jpg', api: 'GET /api/gate/summary?date=today',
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
        n: 2, floor: 2, uv: [0.7, 0.27],
        title: 'เคาน์เตอร์บริการยืม–คืน', sub: 'ชั้น 2 · ระบบห้องสมุดอัตโนมัติ',
        img: '/img/dashboard/counter.jpg', api: 'GET /api/circulation/summary?date=today',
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
    seat: {
        n: 4, floor: 3, uv: [0.53, 0.53],
        title: 'พื้นที่นั่งอ่าน · Pavilion Zone', sub: 'ชั้น 3 · เซนเซอร์นับที่นั่ง',
        img: null, api: 'GET /api/seating/live',
        tiles: (D) => [
            ['ที่นั่งใช้อยู่', fmt(D.gate.by_floor['3']), `/ ${D.seating.seats}`, ''],
            ['อัตราการใช้', `${seatPct(D)}%`, '', ''],
            ['Nap Zone', D.seating.nap_used, `/ ${D.seating.nap_total}`, ''],
        ],
        chart: ['อัตราการใช้ที่นั่งรายชั่วโมง (%)', (D) => D.seating.hourly_pct, '%'],
        extra: (D) => [{ type: 'bars', title: 'ที่นั่งว่างตามโซน', rows: D.seating.zones, unit: 'ที่' }],
        acts: ['ดูแผนผังที่นั่ง', 'ตั้งแจ้งเตือนเมื่อใกล้เต็ม'],
    },
    rooms: {
        n: 5, floor: 4, uv: [0.12, 0.5],
        title: 'ห้องเรียนรู้ A · B · C', sub: 'ชั้น 4 · ระบบจองห้อง LibRoom',
        img: null, api: 'GET /api/libroom/rooms/status',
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
        n: 6, floor: 4, uv: [0.46, 0.68],
        title: 'ห้องอบรมคอมพิวเตอร์', sub: 'ชั้น 4 · ระบบจัดการเครื่องและตารางอบรม',
        img: null, api: 'GET /api/lab/summary?date=today',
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
    ['seat', 'ที่นั่งชั้น 3', `${seatPct(D)}%`, `${D.gate.by_floor['3']} จาก ${D.seating.seats} ที่`],
    ['rooms', 'ห้องเรียนรู้', `${roomsUse(D)}/${D.rooms.list.length}`, 'กำลังใช้งาน'],
    ['lab', 'คอมพิวเตอร์ห้องอบรม', `${D.lab.in_use}/${D.lab.pcs}`, 'เครื่องที่ใช้อยู่'],
];

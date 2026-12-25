// จุดที่คลิกได้บนโมเดล (HS ในต้นแบบ) — ตำแหน่งบนผัง (uv), ชั้น, ชื่อ, รูป, endpoint, การ์ด/กราฟ/ส่วนเสริมของแผงสถิติ
// ทุกฟังก์ชันรับ D = ข้อมูลจาก server (App\Support\DashboardData) · เพิ่มจุดใหม่: เพิ่ม key ที่นี่ + KC (สี)
// + ตำแหน่ง/วัตถุใน buildingScene.js (own(..., key)) + routePts() ถ้าต้องการเส้นนำทาง

import { styleOf } from '@/dashboard/locationStyle';

export const fmt = (v, d = 0) => Number(v).toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
export const HOURS = ['08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20'];
export const nowIdx = () => Math.max(0, Math.min(12, new Date().getHours() - 8));

/**
 * ระบบประตู: ชุดข้อมูลแยกอาคารสำหรับกราฟ · key = 'daily' (รายวันของเดือน) | 'monthly' (รายเดือนของปี)
 * สีอาคารเดียวกับหน้าต่าง LibRoom (locationStyle.js: A / B / MSU SPACE) · พื้นขาวใช้ color · การ์ดสีเข้ม/โฮโลแกรมใช้ holo
 */
export const gateSeries = (G, key, theme = 'light') =>
    G.gates.map((g, i) => ({ label: g.title, short: g.short, color: styleOf({ id: g.loc })[theme === 'light' ? 'color' : 'holo'], data: G[key][i] }));

/** "1–21 ธ.ค." ช่วงของยอดเดือนนี้ */
export const monthRange = () => {
    const d = new Date();
    return `${d.getDate() > 1 ? '1–' : ''}${d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}`;
};

/** "▲ 106% จากเดือนก่อน" (สถิติคอมพิวเตอร์) */
export const changeText = (c) => (c.change == null ? '' : `${c.change >= 0 ? '▲' : '▼'} ${fmt(Math.abs(c.change), 1)}% จากเดือนก่อน`);

/** ระบบจองห้อง LibRoom (host จริง) + ปุ่มท้ายแผงของจุดที่ใช้ LibRoom: 3A, 3B, 4B */
export const LIBROOM_URL = 'https://liboffice.msu.ac.th/libroom';
const LIBROOM_ACTS = [
    { label: 'ดูสถิติระบบ LibRoom', icon: 'chart', open: 'usage' },
    { label: 'ไปยังระบบจองห้อง LibRoom', href: LIBROOM_URL },
];

/** สีประจำจุด (โหมดโฮโลแกรม) */
export const KC = { gate: '#38d6ff', counter: '#ffd34d', secretary: '#ff9a6b', isan: '#ff6bc1', hall: '#7cf2ff', booths: '#4dff9a', nap: '#c6f06b', carrels: '#ffb86b', complab: '#5ee0c8', rooms: '#8c9bff', lab: '#d08bff', a410: '#ff8f8f', a407: '#f4f07a' };

/**
 * tiles(D)  → [[ชื่อ, ค่า, หน่วย, หมายเหตุสีเขียว]]
 * chart     → [หัวข้อ, (D) => ค่ารายชั่วโมง 13 ช่อง, หน่วยใน tooltip]
 * extra(D)  → บล็อกเพิ่มเติม: {type:'bars', title, rows:[[ชื่อ,ค่า]], unit} | {type:'list', title, items:[[ซ้าย,ขวา]]}
 * pulse     → กราฟชีพจร (2A) · daily → กราฟรายวันของเดือนนี้แยกอาคาร (2A) · ไม่ต้องมี chart ถ้าใช้สองอย่างนี้
 * acts      → ปุ่มท้ายแผง: ข้อความ (ยังไม่มีระบบจริง กดแล้วขึ้น toast) | {label, icon, open:'usage'|'computers'|'gate'|'training', need} เปิดหน้าต่างสถิติ (need = key ข้อมูลที่ต้องมี ค่าเริ่มต้น usage) | {label, href} ลิงก์ตัวเล็กเปิดแท็บใหม่
 * sub       → ข้อความ (ใช้ใน tooltip บนโมเดลด้วย) · subOf(D) → ข้อความที่มีตัวเลข แสดงในแผงแทน sub · source → ชื่อระบบในข้อความ "ยังไม่มีข้อมูลจาก…" (จุดที่มี top, ค่าเริ่มต้น ระบบ LibRoom)
 * locked    → URL ตรวจ PIN: กดจุดนี้แล้วเปิด modal แป้นตัวเลข (Components/PinModal.vue) ก่อน ถูกแล้วจึงเปิดแผง
 * tabs      → แท็บในแผง [{key, label, empty}] (2C: สองงานจากสำนักงานเดียวกัน) · empty = แท็บนั้นยังไม่มีข้อมูล
 * empty     → ยังไม่มีข้อมูล: แผงแสดงรูป + ข้อความ "ยังไม่มีข้อมูลสถิติ" ไม่ต้องมี tiles/chart
 *
 * ป้ายหมุด n = ชั้น + ตัวอักษรเรียงตามจุดที่กดได้ (2A, 2B, 2C…) — ไม่ใช่ตัวอักษรในผังที่ผู้ใช้ส่งมา
 * เทียบผังชั้น 2 (resources/plans/floor2.png): จุด B = 2A ประตู · E = 2B เคาน์เตอร์ · G = 2C เลขานุการ · H = 2D ศูนย์อีสานฯ · C โถงกลาง = 2E
 * เทียบผังชั้น 3 (resources/plans/floor3.png): จุด B (ROOM 03–07) + C (ROOM 01–02) = 3A ห้องย่อย · D = 3B Nap Zone · F = 3C (ห้องคอมพิวเตอร์ → แผงแสดงสถิติคอมพิวเตอร์ทุกโซน)
 * เทียบผังชั้น 4 (resources/plans/floor4.png): D ห้องอบรมคอมพิวเตอร์ A412 = 4A · B/C ห้องเรียนรู้ A·B·C (21 ห้อง) = 4B · จุด A ห้องอ่านเดี่ยวหน้าห้องเรียนรู้ = 4C (ผู้ใช้สลับ 4A↔4C) · E ห้อง A410 = 4D · F ห้อง A407 International House = 4E
 */
// แผง 3A/3B/4B โครงเดียวกัน (ผู้ใช้ตกลง 2026-12-21): ผู้ใช้เดือนนี้ + การจองวันนี้ → แยกตามห้อง → ช่วงเวลาที่คนใช้มากที่สุด
const libroomTiles = (d) => [
    ['ผู้ใช้เดือนนี้', Object.values(d.by_room).reduce((a, b) => a + b, 0), 'คน', ''],
    ['การจองวันนี้', d.bookings_today, 'ครั้ง', ''],
];
// เกิน 4 ห้อง = 2 คอลัมน์ ชื่อเหลือแค่เลขห้อง ("NAP-01" → "01")
const libroomRooms = (d) => {
    const rows = Object.entries(d.by_room), two = rows.length > 4;
    return { title: two ? 'แยกตามห้อง (คน · เดือนนี้)' : 'แยกตามห้อง (เดือนนี้)', unit: 'คน', two, rows: rows.map(([k, v]) => [two ? k.match(/\d+$/)?.[0] ?? k : k, v, k]) };
};

export const HS = {
    // 2A = ระบบประตู (ผู้ใช้ตกลง 2026-12-24): ยอดเข้ารวม 3 อาคาร (รวม MSU Space) · เข้าใช้พื้นที่วันนี้แยกอาคาร · ชีพจร
    // ไม่มีรายชั่วโมง / ประเภทผู้ใช้ / "อยู่ในอาคารตอนนี้" (ระบบประตูไม่ส่ง และอาคารเอแทบไม่มีขาออก)
    gate: {
        n: '2A', floor: 2, uv: [0.593, 0.595],
        title: 'ประตูทางเข้า–ออก', sub: 'ชั้น 2 · ระบบประตูอัตโนมัติ',
        img: '/img/dashboard/floor2/b-gate-2.jpg',
        source: 'ระบบประตู',
        tiles: (D) => [
            ['เข้าวันนี้', D.gate.in_today, 'คน', `เมื่อวาน ${fmt(D.gate.yesterday)} คน`],
            ['เข้าเดือนนี้', D.gate.in_month, 'คน', monthRange()],
        ],
        top: (D) => ({ title: 'เข้าใช้พื้นที่วันนี้ แยกอาคาร', unit: 'คน', rows: D.gate.gates.map((g, i) => [g.short, D.gate.today[i], g.title]) }),
        pulse: true, // กราฟชีพจร 60 นาทีล่าสุด (PulseLine.vue) · แสดงเฉพาะที่นี่ ไม่มีแถบใต้ KPI (ผู้ใช้สั่ง 2026-12-24)
        // ไม่มีกราฟรายวันในแผง (ผู้ใช้สั่งเอาออก 2026-12-24) ดูได้ในหน้าต่าง "ดูสถิติผู้เข้าใช้"
        extra: () => [],
        acts: [{ label: 'ดูสถิติผู้เข้าใช้', icon: 'chart', open: 'gate', need: 'gate' }],
    },
    counter: {
        n: '2B', floor: 2, uv: [0.6, 0.47],
        title: 'เคาน์เตอร์บริการยืม–คืน', sub: 'ชั้น 2 · ระบบห้องสมุดอัตโนมัติ',
        img: '/img/dashboard/floor2/e-counter.jpg', empty: true, // ยังเป็นข้อมูลจำลอง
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
        tabs: [
            { key: 'plan', label: 'นโยบายและแผน', empty: true },
            { key: 'personnel', label: 'บุคคล' }, // ข้อมูลจาก LibWork ผ่าน GET /secretary/personnel (dashboard/PersonnelPanel.vue)
        ],
    },
    isan: {
        n: '2D', floor: 2, uv: [0.3, 0.08],
        title: 'ศูนย์สารนิเทศอีสานสิรินธร', sub: 'ชั้น 2 · ข้อมูลท้องถิ่นอีสาน',
        img: '/img/dashboard/floor2/h-isan-2.jpg', empty: true,
    },
    hall: {
        n: '2E', floor: 2, uv: [0.47, 0.47],
        title: 'โถงกลาง', sub: 'ชั้น 2 · โถงเปิดโล่งถึงชั้น 4',
        img: '/img/dashboard/floor2/c-hall-2.jpg', empty: true,
    },
    booths: {
        n: '3A', floor: 3, uv: [0.686, 0.475],
        title: 'ห้องย่อย ROOM 01–07', sub: 'ชั้น 3 · ห้องศึกษาเดี่ยว/กลุ่มเล็ก 7 ห้อง',
        img: '/img/dashboard/floor3/b-rooms-03-07-2.jpg',
        tiles: (D) => libroomTiles(D.booths),
        top: (D) => libroomRooms(D.booths),
        chart: ['ช่วงเวลาที่คนใช้มากที่สุด (เดือนนี้)', (D) => D.booths.hourly_month, ' คน', 'peak'],
        extra: () => [],
        acts: LIBROOM_ACTS,
    },
    nap: {
        n: '3B', floor: 3, uv: [0.851, 0.416],
        title: 'Nap Zone', sub: 'ชั้น 3 · มุมพักผ่อนริมหน้าต่าง (ANAP)',
        img: '/img/dashboard/floor3/d-anap-2.jpg',
        tiles: (D) => libroomTiles(D.nap),
        top: (D) => libroomRooms(D.nap),
        chart: ['ช่วงเวลาที่คนใช้มากที่สุด (เดือนนี้)', (D) => D.nap.hourly_month, ' คน', 'peak'],
        extra: () => [],
        acts: LIBROOM_ACTS,
    },
    // 3C = สถิติคอมพิวเตอร์ทุกโซน (ระบบ ComLib · ผู้ใช้ตกลง 2026-12-23) · DLP อยู่อีกอาคารแต่นับรวม
    complab: {
        n: '3C', floor: 3, uv: [0.09, 0.66],
        title: 'สถิติคอมพิวเตอร์', sub: 'คอมพิวเตอร์ทุกโซน',
        subOf: (D) => (D.complab ? `คอมพิวเตอร์ทุกโซน · ${fmt(D.complab.machineCount)} เครื่อง` : null),
        img: '/img/dashboard/floor3/f-computer-lab.jpg',
        source: 'ระบบคอมพิวเตอร์',
        tiles: (D) => [
            ['เข้าใช้งานทั้งหมด', D.complab.sessions, 'ครั้ง', changeText(D.complab)],
            ['โซนที่ใช้งานสูงสุด', D.complab.leading?.short ?? '–', '', D.complab.leading ? `${fmt(D.complab.leading.sessions)} ครั้ง · ${fmt(D.complab.leading.share, 1)}%` : ''],
        ],
        top: (D) => ({ title: 'จำนวนครั้งแยกตามโซน (เดือนนี้)', unit: 'ครั้ง', rows: D.complab.zones.map((z) => [z.short, z.sessions, z.label]) }),
        chart: ['ช่วงเวลาที่คนใช้มากที่สุด (เดือนนี้)', (D) => D.complab.hourly, ' ครั้ง', 'peak'],
        extra: () => [],
        acts: [{ label: 'ดูสถิติคอมพิวเตอร์', icon: 'chart', open: 'computers', need: 'complab' }],
    },
    carrels: {
        n: '4C', floor: 4, uv: [0.215, 0.43],
        title: 'ห้องอ่านเดี่ยว (Carrel)', sub: 'ชั้น 4 · ทางเดินหน้าห้องเรียนรู้',
        img: '/img/dashboard/floor4/a-carrels.jpg', empty: true, // ยังเป็นข้อมูลจำลอง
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
        img: '/img/dashboard/floor4/b-learning-rooms-2.jpg',
        tiles: (D) => libroomTiles(D.rooms),
        top: (D) => libroomRooms(D.rooms),
        chart: ['ช่วงเวลาที่คนใช้มากที่สุด (เดือนนี้)', (D) => D.rooms.hourly_month, ' คน', 'peak'],
        extra: () => [],
        acts: LIBROOM_ACTS,
    },
    lab: {
        n: '4A', floor: 4, uv: [0.415, 0.678],
        title: 'ห้องอบรมคอมพิวเตอร์ A412', sub: 'ชั้น 4 · ระบบจัดการเครื่องและตารางอบรม',
        img: '/img/dashboard/floor4/c-a412-2.jpg', empty: true, // ยังเป็นข้อมูลจำลอง
        tiles: (D) => [
            ['เครื่องใช้งานอยู่', D.lab.in_use, `/ ${D.lab.pcs}`, ''],
            ['ผู้เข้าอบรมวันนี้', D.lab.trainees_today, 'คน', ''],
            ['คลาสวันนี้', D.lab.classes.length, 'คลาส', ''],
        ],
        chart: ['เครื่องที่ใช้งานรายชั่วโมง', (D) => D.lab.hourly_in_use, ' เครื่อง'],
        extra: (D) => [{ type: 'list', title: 'ตารางอบรมวันนี้', items: D.lab.classes.map((c) => [`${c[0]} · ${c[1]}`, c[2]]) }],
        acts: ['ดูตารางอบรมทั้งเดือน', 'จองห้องอบรม'],
    },
    a410: {
        n: '4D', floor: 4, uv: [0.7, 0.352],
        title: 'ห้องอบรมคอมพิวเตอร์ A410 · สถิติ E-TRAINING', sub: 'ชั้น 4 · ระบบอบรมออนไลน์ E-TRAINING',
        img: '/img/dashboard/floor4/e-a410-2.jpg',
        source: 'ระบบ E-TRAINING',
        // ยอดสะสมทั้งระบบ (API ไม่แยกเดือน/ห้อง · ผู้ใช้ตกลง 2026-12-25)
        tiles: (D) => [
            ['ผู้เข้าอบรมทั้งหมด', D.a410.learners, 'คน', `${fmt(D.a410.faculties.length)} คณะ/หน่วยงาน`],
            ['การลงทะเบียนเรียน', D.a410.enrollments.total, 'ครั้ง', `เรียนจบ ${fmt(D.a410.enrollments.rate, 1)}%`],
        ],
        top: (D) => ({ title: 'การลงทะเบียนแยกตามหมวดหมู่ (ครั้ง)', unit: '', rows: D.a410.categories.map((c) => [c.name.replace(/^AI For /i, ''), c.count, c.name]) }),
        extra: (D) => [
            { type: 'list', title: 'ผลการเรียน', items: [['อัตราผ่านแบบทดสอบ', `${fmt(D.a410.quiz.rate, 1)}%`], ['หลักสูตรทั้งหมด', `${fmt(D.a410.courses)} หลักสูตร`]] },
            { type: 'list', title: 'หลักสูตรยอดนิยม', items: D.a410.popular.slice(0, 3).map((c, i) => [`${i + 1}. ${c.title}`, `${fmt(c.count)} ครั้ง`]) },
        ],
        acts: [{ label: 'ดูสถิติ E-TRAINING', icon: 'chart', open: 'training', need: 'a410' }],
    },
    a407: {
        n: '4E', floor: 4, uv: [0.882, 0.1],
        title: 'ห้องอบรมคอมพิวเตอร์ A407', sub: 'ชั้น 4 · International House',
        img: '/img/dashboard/floor4/f-a407-2.jpg', empty: true,
    },
};

/** แถบ KPI บนสุด [key ของจุด, ชื่อ, ค่า, คำอธิบาย (HTML สั้น)] */
export const kpis = (D) => [
    ['gate', 'ผู้เข้าใช้วันนี้', D.gate ? fmt(D.gate.in_today) : '–', D.gate ? `เมื่อวาน ${fmt(D.gate.yesterday)} คน` : 'ระบบประตู'],
    ['gate', 'ผู้เข้าใช้เดือนนี้', D.gate ? fmt(D.gate.in_month) : '–', `คน · ${monthRange()}`],
    ['counter', 'ยืม–คืนวันนี้', fmt(D.circulation.borrow + D.circulation.return), `ยืม ${D.circulation.borrow} · คืน ${D.circulation.return}`],
    ['booths', 'ห้องย่อยชั้น 3', D.booths ? fmt(D.booths.bookings_today) : '–', 'การจองวันนี้'],
    ['rooms', 'ห้องเรียนรู้', D.rooms ? fmt(D.rooms.bookings_today) : '–', 'การจองวันนี้'],
    ['lab', 'คอมพิวเตอร์ห้องอบรม', `${D.lab.in_use}/${D.lab.pcs}`, 'เครื่องที่ใช้อยู่'],
];

/** ชีพจร "สแกนเข้าใช้บริการ" (ระบบประตู): คนเข้าในชั่วโมงล่าสุด + ข้อความเมื่อยังไม่มีจังหวะให้ดู */
export const pulseSum = (G) => G.pulse.reduce((a, p) => a + p[1], 0);
export const pulseNote = (G) => {
    if (!G.every) return 'ตั้งรอบดึงอัตโนมัติในหลังบ้านก่อน จึงจะเห็นชีพจร';
    if (G.stale) return 'ตอนนี้ติดต่อระบบประตูไม่ได้ แสดงค่าล่าสุด';
    if (!G.pulse.length) return 'กำลังเก็บจังหวะ… เส้นจะขยับทุกครั้งที่ได้ข้อมูลใหม่';
    return null;
};
/** แถบละอาคาร สีเดียวกับกราฟอาคารอื่น ๆ (locationStyle.js) */
export const pulseLanes = (G, theme) => gateSeries(G, 'daily', theme).map((s) => ({ label: s.short, color: s.color }));
/** รอบที่สแกนเข้ามากที่สุดในชั่วโมงล่าสุด { time: "10:42", n } · null = ยังไม่มีคนเข้า */
export const pulsePeak = (G) => {
    const top = G.pulse.reduce((a, p) => (p[1] > (a?.[1] ?? 0) ? p : a), null);
    return top ? { time: new Date(top[0] * 1000).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false }), n: top[1] } : null;
};

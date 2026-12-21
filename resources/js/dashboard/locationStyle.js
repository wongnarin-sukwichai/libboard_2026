// สีและชื่อสั้นประจำอาคารใน modal สถิติ LibRoom (key = location id ใน LibRoom) — ผู้ใช้รับแล้ว 2026-12-21
// color = พื้นขาว · holo = โหมดโฮโลแกรม (สีหมุดหน้าแรก) · ผ่านตัวตรวจตาบอดสี ห้ามสลับตามอันดับ
const STYLE = {
    1: { short: 'อาคาร A', color: '#3f6fb5', holo: '#ffd34d' },
    2: { short: 'อาคาร B', color: '#e8ab00', holo: '#38d6ff' },
    3: { short: 'MSU SPACE', color: '#b4502a', holo: '#ff6bc1' },
};
export const styleOf = (loc) => STYLE[loc.id] ?? { short: loc.title, color: '#6f695c', holo: '#b4cdef' }; // อาคารใหม่ที่ยังไม่ได้กำหนดสี

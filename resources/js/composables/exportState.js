import { reactive } from 'vue';

// สถานะ "กำลังสร้างรูป" (useExportImage.js) แยกไฟล์ไว้ ให้ useTween อ่านได้โดยไม่ลากไลบรารีสร้างรูปเข้าทุกหน้า
// busy = true → ตัวเลข/กราฟทุกตัวแสดงค่าสุดท้ายทันที (ไม่ค้างที่ 0 ถ้ายังไม่เคยเลื่อนมาเห็น หรือยังวิ่งไม่จบ)
export const exportState = reactive({ busy: false, stamp: '' });

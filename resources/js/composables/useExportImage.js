import { nextTick } from 'vue';
import { toBlob } from 'html-to-image';
import { notify } from '@/Components/FlashToast.vue';
import { exportState } from '@/composables/exportState';
import light from '../../fonts/Mornamchi-Light.woff2?url';
import regular from '../../fonts/Mornamchi-Regular.woff2?url';
import bold from '../../fonts/Mornamchi-Bold.woff2?url';

/**
 * ส่งออกหน้าต่างสถิติเป็นรูป PNG เพื่อใส่รายงาน Word (ผู้ใช้ตกลง 2026-12-24)
 * - รูปเป็นพื้นขาวเสมอ: ระหว่างสร้างรูป exportState.busy = true → Home ส่ง holo=false ให้หน้าต่าง (สีอาคารชุดพื้นขาว)
 *   แล้วมีแผ่นบังจอ "กำลังสร้างรูป…" ใน Modal.vue ไม่ให้เห็นหน้าต่างกระพริบเป็นสีขาว
 * - ทั้งหน้าต่าง (ผู้ใช้เลือก) · ความละเอียด 2 เท่า · ท้ายรูปมีบรรทัด "ส่งออกจาก LibBoard … เมื่อ …" (.export-only)
 * - ส่วนที่มีคลาส no-export (ปุ่มปิด/ปุ่มส่งออก) ไม่อยู่ในรูป
 * - ยังไม่ใช้กับข้อมูลการเงิน/บุคคล (ผู้ใช้สั่ง)
 */
export { exportState };

const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const stampText = () => {
    const d = new Date();
    const date = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
    const time = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    return `ส่งออกจาก LibBoard · สำนักวิทยบริการ มหาวิทยาลัยมหาสารคาม · เมื่อ ${date} ${time} น.`;
};
const fileName = (title) => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return `${title.replace(/[\\/:*?"<>|()]/g, '').trim()} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.png`;
};

// ฝังฟอนต์ Mornamchi ลงรูปเอง (ให้ไลบรารีหาเองแล้วรูปออกมาเป็นฟอนต์ระบบ ผู้ใช้ลองแล้ว 2026-12-24)
let fontCss = null;
const toDataUrl = async (url) => {
    const blob = await (await fetch(url)).blob();
    return new Promise((ok, fail) => Object.assign(new FileReader(), { onload: (e) => ok(e.target.result), onerror: fail }).readAsDataURL(blob));
};
const fonts = () => (fontCss ??= Promise.all([[light, '100 300'], [regular, '400 500'], [bold, '600 900']].map(async ([u, w]) =>
    `@font-face { font-family: 'Mornamchi'; src: url(${await toDataUrl(u)}) format('woff2'); font-weight: ${w}; }`)).then((r) => r.join('\n')).catch((e) => ((fontCss = null), Promise.reject(e))));

async function render(node) {
    exportState.stamp = stampText();
    exportState.busy = true;
    document.body.classList.add('exporting');
    try {
        await nextTick();
        await frame(); // ให้สี/คลาสชุดพื้นขาวแสดงผลก่อนถ่าย
        const opts = {
            fontEmbedCSS: await fonts(),
            pixelRatio: 2,
            backgroundColor: '#ffffff',
            filter: (n) => !n.classList?.contains('no-export'),
            style: { margin: '0', transform: 'none', boxShadow: 'none' },
        };
        await toBlob(node, opts); // รอบแรกโหลดฟอนต์/รูปเข้าแคช (Safari มักได้ภาพไม่ครบในรอบแรก)
        return await toBlob(node, opts);
    } finally {
        document.body.classList.remove('exporting');
        exportState.busy = false;
    }
}

export async function exportImage(node, title, how = 'copy') {
    if (!node || exportState.busy) return;
    try {
        if (how === 'copy' && window.ClipboardItem && navigator.clipboard?.write) {
            // ส่ง Promise ให้ ClipboardItem ทันที (Safari ต้องเรียก write ในจังหวะที่กดปุ่ม)
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': render(node) })]);
            notify('success', 'คัดลอกรูปแล้ว ไปที่ Word แล้วกด Ctrl+V เพื่อวาง');
            return;
        }
        const blob = await render(node);
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: fileName(title) });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        notify('success', how === 'copy' ? 'เบราว์เซอร์นี้คัดลอกรูปไม่ได้ จึงบันทึกเป็นไฟล์แทน' : 'บันทึกรูปแล้ว');
    } catch (e) {
        console.error(e);
        notify('error', 'สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
}

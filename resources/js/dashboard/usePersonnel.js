import { reactive, ref, watch } from 'vue';

// สถิติงานบุคคล (LibWork) ของแท็บ "บุคคล" หมุด 2C · ส่งมาหลังตรวจคุกกี้ PIN เลขานุการเท่านั้น (ไม่อยู่ใน /data/dashboard)
// GET /secretary/personnel?fy= → { stats } · 401 = PIN เลขานุการหมดอายุ/ถูกเปลี่ยน (onLocked)

export async function getPersonnel(fy = null) {
    const res = await fetch(`/secretary/personnel${fy ? `?fy=${fy}` : ''}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (res.status === 401) {
        const e = new Error('locked');
        e.locked = true;
        throw e;
    }
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()).stats;
}

/**
 * ปีงบนี้ สำหรับแผงขวา: โหลดเมื่อ active() เป็นจริง แล้วดึงซ้ำทุก 60 วิ (server ดึงจาก LibWork ตามรอบที่ตั้งในหลังบ้าน)
 * @returns {{ state }} state = { loaded, stats, error }
 */
export function usePersonnel(active, onLocked) {
    const state = reactive({ loaded: false, stats: null, error: '' });
    let timer = null;

    async function load() {
        if (document.hidden) return;
        try {
            state.stats = await getPersonnel();
            state.error = '';
        } catch (e) {
            if (e.locked) return onLocked();
            if (!state.stats) state.error = 'ดึงข้อมูลไม่สำเร็จ กรุณาลองใหม่ภายหลัง';
        } finally {
            state.loaded = true;
        }
    }
    watch(active, (on) => {
        clearInterval(timer);
        if (!on) return;
        load();
        timer = setInterval(load, 60000);
    }, { immediate: true });

    return { state, stop: () => clearInterval(timer) };
}

/** หน้าต่างสถิติงานบุคคล: เลือกปีงบ (ปีงบนี้มาจาก current() · ปีก่อนดึงครั้งเดียวแล้วจำ) */
export function usePersonnelYears(current) {
    const fy = ref(current().fiscal_year);
    const shown = ref(fy.value);
    const cache = reactive({});
    const loading = ref(false);
    const error = ref('');
    let seq = 0;
    watch(fy, async (y) => {
        if (y === shown.value) return;
        error.value = '';
        if (y === current().fiscal_year || cache[y]) {
            shown.value = y;
            return;
        }
        const id = ++seq;
        loading.value = true;
        try {
            cache[y] = await getPersonnel(y);
            if (id === seq) shown.value = y;
        } catch {
            if (id === seq) {
                error.value = 'ดึงข้อมูลปีงบที่เลือกไม่สำเร็จ กรุณาลองใหม่ภายหลัง';
                fy.value = shown.value;
            }
        } finally {
            if (id === seq) loading.value = false;
        }
    });
    return { fy, shown, cache, loading, error };
}

/** ส่วนของแถบ "วันนี้" [key, ชื่อ, สี] (ส่วนที่เหลือ = ยังไม่ลงเวลา สีเทา) */
export const TODAY_PARTS = [
    ['ontime', 'มาตรงเวลา', '#2fbf71'],
    ['late', 'สาย', '#f0a020'],
    ['leave', 'ลา', '#8c9bff'],
    ['duty', 'ไปราชการ', '#38bdf8'],
];

import { computed, reactive, ref, watch } from 'vue';

// ดูย้อนหลังในหน้าต่างสถิติ (LibRoom / คอมพิวเตอร์ · ผู้ใช้ตกลง 2026-12-23)
// เดือนปัจจุบันใช้ข้อมูลจาก /data/dashboard (อัปเดตทุก 10 วิ) · เดือนอื่นดึง GET /data/history/{source}?month=Y-m ครั้งเดียวแล้วจำไว้
// ระหว่างโหลดยังแสดงข้อมูลชุดเดิม (ตัวเลขไหลไปค่าใหม่เมื่อได้มา) · ดึงไม่ได้ = ขึ้นข้อความ + เลือกกลับเป็นช่วงเดิม

/** ["2026-12", "2026-11", "2026-10"] → [{key, label: "ธันวาคม 2569"}] */
export const monthOptions = (key, n) => {
    const [y, m] = key.split('-').map(Number);
    return Array.from({ length: n }, (_, i) => {
        const d = new Date(y, m - 1 - i, 1);
        return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) };
    });
};

/**
 * @param source  'libroom' | 'comlib'
 * @param current () => ข้อมูลเดือนปัจจุบัน (มี .month = "Y-m")
 * @param count   จำนวนเดือนในตัวเลือก (รวมเดือนนี้)
 * @returns {{ months, month, view, loading, error }} month = ช่วงที่เลือก (v-model) · view = ข้อมูลที่แสดงอยู่
 */
export function useHistory(source, current, count = 3) {
    const months = computed(() => monthOptions(current().month, count));
    const month = ref(current().month);
    const shown = ref(current().month);
    const cache = reactive({});
    const loading = ref(false);
    const error = ref('');
    let seq = 0;

    watch(month, async (m) => {
        if (m === shown.value) return;
        error.value = '';
        if (m === current().month || cache[m]) {
            shown.value = m;
            return;
        }
        const id = ++seq;
        loading.value = true;
        try {
            const res = await fetch(`/data/history/${source}?month=${m}`, { headers: { Accept: 'application/json' } });
            if (res.status === 401) return window.location.reload(); // PIN หน้าแรกเปลี่ยน
            if (!res.ok) throw new Error(String(res.status));
            cache[m] = await res.json();
            if (id === seq) shown.value = m;
        } catch {
            if (id === seq) {
                error.value = 'ดึงข้อมูลช่วงที่เลือกไม่สำเร็จ กรุณาลองใหม่ภายหลัง';
                month.value = shown.value;
            }
        } finally {
            if (id === seq) loading.value = false;
        }
    });

    const view = computed(() => (shown.value === current().month ? current() : cache[shown.value]));
    return { months, month, view, loading, error };
}

import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { exportState } from '@/composables/exportState';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

/**
 * สำเนาของชุดตัวเลขที่ค่อย ๆ ขยับ: ครั้งแรกโตจาก 0 (รอ active = true) ครั้งต่อไปไหลจากค่าที่เห็นอยู่ไปค่าใหม่
 * ใช้ได้กับทุกอย่างที่มาจากตัวเลข (ข้อความ, ความสูงแท่ง, โค้ง) · prefers-reduced-motion = ได้ค่าสุดท้ายทันที · แบบเดียวกับ mskresilience
 */
export function useTweenedList(source, duration = 900, active = ref(true)) {
    const shown = ref(source().map(() => 0));
    let frame = 0;
    let target = [];
    const animate = () => {
        const next = source();
        if (!active.value || (next.length === target.length && next.every((v, i) => v === target[i]))) return; // ดึงข้อมูลซ้ำแล้วค่าเท่าเดิม ไม่ต้องขยับ
        target = [...next];
        cancelAnimationFrame(frame);
        if (reduced()) return void (shown.value = next);
        const from = next.map((_, i) => shown.value[i] ?? 0), start = performance.now();
        const step = (now) => {
            const t = Math.min(1, Math.max(0, (now - start) / duration)), k = easeOutCubic(t);
            shown.value = next.map((to, i) => from[i] + (to - from[i]) * k);
            if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
    };
    watch([source, active], animate, { immediate: true });
    onBeforeUnmount(() => cancelAnimationFrame(frame));
    return computed(() => (exportState.busy ? source() : shown.value)); // สร้างรูป = ค่าสุดท้ายทันที
}

export function useTweened(source, duration, active) {
    const list = useTweenedList(() => [source()], duration, active);
    return computed(() => list.value[0]);
}

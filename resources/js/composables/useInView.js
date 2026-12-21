import { onBeforeUnmount, ref, watch } from 'vue';

/**
 * true เมื่อ element เลื่อนมาให้เห็นแล้ว (แล้วคง true ตลอด) — กราฟที่อยู่ล่างจอจะขยับตอนผู้ใช้เลื่อนไปถึง
 * เฝ้าดู ref ด้วย watch (ไม่ใช่ onMounted) เพราะเนื้อหาใน Modal ถูกสร้างทีหลัง · แบบเดียวกับ mskresilience
 */
export function useInView(target, threshold = 0.25) {
    const inView = ref(false);
    let observer = null;
    watch(
        target,
        (el) => {
            observer?.disconnect();
            if (!el || inView.value) return;
            if (typeof IntersectionObserver === 'undefined') return void (inView.value = true);
            observer = new IntersectionObserver(
                (entries) => {
                    if (!entries.some((e) => e.isIntersecting)) return;
                    inView.value = true;
                    observer.disconnect();
                },
                { threshold },
            );
            observer.observe(el);
        },
        { immediate: true, flush: 'post' },
    );
    onBeforeUnmount(() => observer?.disconnect());
    return inView;
}

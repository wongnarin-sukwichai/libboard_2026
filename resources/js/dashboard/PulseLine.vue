<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

// กราฟ "สแกนเข้าใช้บริการ · 60 นาทีล่าสุด" (แผง 2A · ผู้ใช้ตกลง 2026-12-24): เส้นแบบคลื่นหัวใจ 1 แถบต่ออาคาร สีตามอาคาร
// จุดจริงจากระบบประตู [วินาที unix, รวม, [แยกอาคาร]] → 1 จังหวะต่อรอบที่ดึง สูงตามจำนวนคน (สเกลเดียวกันทุกแถบ) · ไม่มีคนเข้า = เส้นราบ
// เวลาใต้กราฟทุก 15 นาที · เส้นประตั้ง = รอบที่คนเข้ามากที่สุด · ไม่เติมค่าปลอมระหว่างรอบ
// เส้นเลื่อนตามเวลาจริงทุกวินาที + เส้นสแกนวิ่ง · prefers-reduced-motion = ไม่วิ่ง ไม่เลื่อนทีละวินาที
const props = defineProps({
    points: { type: Array, required: true },
    lanes: { type: Array, required: true }, // [{ label, color }] ตามลำดับอาคารใน points[i][2]
    window: { type: Number, default: 3600 },
});

const el = ref(null);
const W = ref(0);
const H = ref(0);
const now = ref(Date.now() / 1000);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let ro, timer;
onMounted(() => {
    ro = new ResizeObserver(() => {
        W.value = el.value?.clientWidth ?? 0;
        H.value = el.value?.clientHeight ?? 0;
    });
    ro.observe(el.value);
    timer = setInterval(() => (now.value = Date.now() / 1000), reduce ? 30000 : 1000);
});
onBeforeUnmount(() => {
    ro?.disconnect();
    clearInterval(timer);
});

const L = 64, R = 6, B = 18;
const clock = (t) => new Date(t * 1000).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
const chart = computed(() => {
    if (!W.value) return null;
    const start = now.value - props.window, cw = W.value - L - R, lh = (H.value - B) / props.lanes.length;
    const xOf = (t) => L + ((t - start) / props.window) * cw;
    const pts = props.points.filter((p) => p[0] > start);
    const max = Math.max(1, ...pts.flatMap((p) => p[2] ?? []));
    const lanes = props.lanes.map((lane, i) => {
        const base = lh * i + lh * 0.72, room = lh * 0.62;
        let d = `M${L} ${base}`;
        for (const p of pts) {
            const n = p[2]?.[i] ?? 0;
            if (!n) continue;
            // ราบ → จุ่มเล็ก → พุ่งขึ้น → ลงต่ำกว่าเส้น → กลับเส้น (QRS)
            const x = xOf(p[0]), h = Math.max(3, (n / max) * room);
            d += ` L${x - 6} ${base} L${x - 3.5} ${base + 2.5} L${x - 1} ${base - h} L${x + 2.5} ${base + h * 0.25} L${x + 6} ${base}`;
        }
        return { ...lane, d: `${d} L${W.value - R} ${base}`, ty: base + 4 };
    });
    const ticks = [];
    for (let t = Math.ceil(start / 900) * 900; t <= now.value; t += 900) ticks.push({ x: xOf(t), label: clock(t) });
    const top = pts.reduce((a, p) => (p[1] > (a?.[1] ?? 0) ? p : a), null);
    return { lanes, ticks, peak: top ? { x: xOf(top[0]) } : null };
});
</script>

<template>
    <div ref="el" class="pulse-line" role="img" aria-label="กราฟจำนวนคนสแกนเข้าในแต่ละรอบ 60 นาทีล่าสุด แยกตามอาคาร">
        <svg v-if="chart" :viewBox="`0 0 ${W} ${H}`">
            <line v-for="t in chart.ticks" :key="t.label" :x1="t.x" :x2="t.x" y1="0" :y2="H - B" class="grid" />
            <text v-for="t in chart.ticks" :key="`l${t.label}`" :x="t.x" :y="H - 4" text-anchor="middle" font-size="10" class="ax">{{ t.label }}</text>
            <line v-if="chart.peak" :x1="chart.peak.x" :x2="chart.peak.x" y1="0" :y2="H - B" class="peak" />
            <g v-for="l in chart.lanes" :key="l.label">
                <text x="0" :y="l.ty" font-size="11" class="ax">{{ l.label }}</text>
                <path :d="l.d" fill="none" :stroke="l.color" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" :style="{ filter: `drop-shadow(0 0 2px ${l.color})` }" />
            </g>
        </svg>
        <i v-if="!reduce" class="scan" />
    </div>
</template>

<style scoped>
.pulse-line { position: relative; overflow: hidden; height: 100%; }
.pulse-line svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.grid { stroke: var(--dgrid, rgba(0, 0, 0, 0.08)); }
.ax { fill: var(--dlab, #8a8476); }
.peak { stroke: var(--dmark, #16150f); stroke-width: 1; stroke-dasharray: 3 3; opacity: 0.7; }
.scan { position: absolute; top: 0; bottom: 18px; left: 24px; width: 40px; background: linear-gradient(90deg, transparent, var(--scan, rgba(56, 214, 255, 0.18))); animation: pulse-scan 4s linear infinite; pointer-events: none; }
@keyframes pulse-scan {
    to { left: 100%; }
}
</style>

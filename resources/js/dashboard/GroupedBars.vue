<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { fmt } from '@/dashboard/hotspots';

// สีเส้น/กล่อง (--u-*) มาจาก .usage-modal ใน UsageModal.vue
// กราฟแท่งจัดกลุ่ม (SVG): 1 กลุ่มต่อ label, 1 แท่งต่อ series · ชี้/แตะ/Tab ที่กลุ่มแล้วขึ้นกล่องตัวเลข
// series: [{ label, data: [ค่าต่อกลุ่ม], color: 'สีเดียว' | [สีต่อกลุ่ม] }] · total = แสดงยอดรวมของกลุ่มในกล่อง
const props = defineProps({
    labels: { type: Array, required: true },
    series: { type: Array, required: true },
    unit: { type: String, default: '' },
    total: { type: Boolean, default: false },
    name: { type: String, required: true }, // ชื่อกราฟสำหรับโปรแกรมอ่านหน้าจอ
});

const el = ref(null);
const W = ref(0);
const H = ref(0);
const hover = ref(-1);
let ro;
onMounted(() => {
    ro = new ResizeObserver(() => {
        W.value = el.value?.clientWidth ?? 0;
        H.value = el.value?.clientHeight ?? 0;
    });
    ro.observe(el.value);
});
onBeforeUnmount(() => ro?.disconnect());

const colorOf = (s, i) => (Array.isArray(s.color) ? s.color[i] : s.color);
const shown = useTweenedList(() => props.series.flatMap((s) => s.data), 1000, useInView(el, 0.4)); // แท่งงอกจากฐาน
const L = 44, R = 4, T = 10, B = 24;
const chart = computed(() => {
    if (!W.value) return null;
    // แกนตั้งเลขกลม ~5 ช่วง
    const raw = Math.max(...props.series.flatMap((s) => s.data), 1);
    const p = 10 ** Math.floor(Math.log10(raw / 5)), step = Math.max(1, ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw / 5) ?? 10) * p);
    const max = Math.ceil(raw / step) * step, ih = H.value - T - B, gw = (W.value - L - R) / props.labels.length;
    const n = props.series.length, bw = Math.min(30, (gw * 0.72 - 2 * (n - 1)) / n), used = n * bw + 2 * (n - 1);
    return {
        ticks: Array.from({ length: Math.round(max / step) + 1 }, (_, i) => ({ y: T + ih * (1 - (i * step) / max), v: i * step })),
        groups: props.labels.map((label, g) => ({
            label, x: L + g * gw, w: gw, cx: L + g * gw + gw / 2,
            bars: props.series.map((s, i) => {
                const v = shown.value[i * props.labels.length + g] ?? 0, h = v ? Math.max(Math.min(2, v), (ih * v) / max) : 0;
                return { x: L + g * gw + (gw - used) / 2 + i * (bw + 2), y: T + ih - h, w: bw, h, color: colorOf(s, g) };
            }),
        })),
    };
});
const tip = computed(() => {
    const g = chart.value?.groups[hover.value];
    if (!g) return null;
    const rows = props.series.map((s) => ({ label: s.label, v: s.data[hover.value], color: colorOf(s, hover.value) }));
    const left = g.cx > W.value / 2, room = left ? g.x : W.value - g.x - g.w; // จอแคบ: ที่ข้างกลุ่มไม่พอ ให้ชิดขอบกราฟแทน ไม่ล้นออกนอกจอ
    const side = room < 200 ? { [left ? 'left' : 'right']: 0 } : left ? { right: `${W.value - g.x + 6}px` } : { left: `${g.x + g.w + 6}px` }; // วางข้างกลุ่ม ไม่บังแท่งที่ชี้
    return { label: g.label, rows, sum: rows.reduce((a, r) => a + r.v, 0), side };
});
const aria = (g) => `${props.labels[g]}: ${props.series.map((s) => `${s.label} ${fmt(s.data[g])}`).join(', ')} ${props.unit}`;
</script>

<template>
    <div ref="el" class="gb" @mouseleave="hover = -1">
        <svg v-if="chart" :viewBox="`0 0 ${W} ${H}`" role="group" :aria-label="name">
            <g v-for="t in chart.ticks" :key="t.v">
                <line :x1="L" :x2="W - R" :y1="t.y" :y2="t.y" :style="{ stroke: 'var(--u-grid)' }" />
                <text :x="L - 8" :y="t.y + 4" text-anchor="end" font-size="11" class="ax">{{ fmt(t.v) }}</text>
            </g>
            <g v-for="(g, i) in chart.groups" :key="g.label" tabindex="0" role="img" :aria-label="aria(i)" @mouseenter="hover = i" @click="hover = i" @focus="hover = i" @blur="hover = -1">
                <rect :x="g.x" y="0" :width="g.w" :height="H - B" rx="6" :style="{ fill: hover === i ? 'var(--u-hover)' : 'transparent' }" />
                <rect v-for="(b, j) in g.bars" :key="j" :x="b.x" :y="b.y" :width="b.w" :height="b.h" :rx="Math.min(4, b.h / 2)" :fill="b.color" />
                <text v-if="g.w >= 28 || i % 2" :x="g.cx" :y="H - 6" text-anchor="middle" :font-size="g.w < 34 ? 10 : 12" class="ax">{{ g.label }}</text>
            </g>
        </svg>
        <div v-if="tip" class="tipbox" :style="tip.side">
            <b>{{ tip.label }}</b>
            <span v-for="r in tip.rows" :key="r.label"><i :style="{ background: r.color }" />{{ r.label }}<em>{{ fmt(r.v) }}</em></span>
            <span v-if="total" class="sum">รวม<em>{{ fmt(tip.sum) }} {{ unit }}</em></span>
        </div>
    </div>
</template>

<style scoped>
.gb { position: relative; height: 240px; }
.gb > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.gb g:focus { outline: none; }
.ax { fill: var(--color-muted); }
.tipbox { position: absolute; top: 0; z-index: 1; display: grid; gap: 3px; white-space: nowrap; padding: 9px 12px; border: 1px solid var(--u-tip-line); border-radius: 10px; background: var(--u-tip); color: #fff; font-size: 12px; pointer-events: none; }
.tipbox span { display: flex; align-items: center; gap: 7px; }
.tipbox i { width: 9px; height: 9px; border-radius: 3px; flex: none; }
.tipbox em { margin-left: auto; padding-left: 12px; font-style: normal; font-weight: 700; font-variant-numeric: tabular-nums; }
.tipbox .sum { margin-top: 2px; padding-top: 4px; border-top: 1px solid rgba(255, 255, 255, 0.2); }
</style>

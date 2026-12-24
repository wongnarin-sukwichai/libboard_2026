<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { fmt } from '@/dashboard/hotspots';

// กราฟแท่งซ้อนรายวัน (ผู้เข้าใช้แต่ละวันของเดือน แยกสีอาคาร) · แผง 2A, ภาพรวม และหน้าต่างสถิติประตู
// series: [{ label, color, data: [ค่าต่อวัน] }] · labels = วันที่ · ชี้/แตะที่แท่งแล้วขึ้นตัวเลขแยกอาคาร
// สีเส้น/ตัวอักษร: ในหน้าต่างใช้ --u-grid / --color-muted ของ .usage-modal · ในแผงใช้ --dgrid / --dlab (dashboard.css)
const props = defineProps({
    labels: { type: Array, required: true },
    series: { type: Array, required: true },
    unit: { type: String, default: 'คน' },
    mark: { type: Number, default: -1 }, // แท่งที่เน้น (วันนี้)
    name: { type: String, default: 'ผู้เข้าใช้รายวัน แยกตามอาคาร' },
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

const n = computed(() => props.labels.length);
const shown = useTweenedList(() => props.series.flatMap((s) => s.data), 1000, useInView(el, 0.3)); // แท่งงอกจากฐาน
const sums = computed(() => props.labels.map((_, i) => props.series.reduce((a, s) => a + (s.data[i] ?? 0), 0)));
const L = 40, R = 4, T = 8, B = 20;
const chart = computed(() => {
    if (!W.value || !n.value) return null;
    const raw = Math.max(...sums.value, 1);
    const p = 10 ** Math.floor(Math.log10(raw / 3)), step = Math.max(1, ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw / 3) ?? 10) * p);
    const max = Math.ceil(raw / step) * step, ih = H.value - T - B, gw = (W.value - L - R) / n.value, bw = Math.max(2, gw * 0.7);
    const every = gw < 9 ? 7 : gw < 16 ? 5 : gw < 26 ? 2 : 1;
    return {
        ticks: Array.from({ length: Math.round(max / step) + 1 }, (_, i) => ({ y: T + ih * (1 - (i * step) / max), v: i * step })),
        cols: props.labels.map((label, i) => {
            let y = T + ih;
            const parts = props.series.map((s, j) => {
                const h = ((shown.value[j * n.value + i] ?? 0) / max) * ih;
                y -= h;
                return { y, h, color: s.color };
            });
            return { label, x: L + i * gw, w: gw, bx: L + i * gw + (gw - bw) / 2, bw, top: y, parts, show: (i + 1) % every === 0 || i === 0 };
        }),
    };
});
const tip = computed(() => {
    const c = chart.value?.cols[hover.value];
    if (!c) return null;
    const left = c.x + c.w / 2 > W.value / 2;
    return {
        label: `วันที่ ${c.label}`,
        rows: props.series.map((s) => ({ label: s.label, v: s.data[hover.value] ?? 0, color: s.color })),
        sum: sums.value[hover.value],
        side: left ? { right: `${Math.max(0, W.value - c.x + 4)}px` } : { left: `${c.x + c.w + 4}px` },
    };
});
const aria = (i) => `วันที่ ${props.labels[i]}: ${props.series.map((s) => `${s.label} ${fmt(s.data[i] ?? 0)}`).join(', ')} ${props.unit}`;
</script>

<template>
    <div ref="el" class="dstack" @mouseleave="hover = -1">
        <svg v-if="chart" :viewBox="`0 0 ${W} ${H}`" role="group" :aria-label="name">
            <g v-for="t in chart.ticks" :key="t.v">
                <line :x1="L" :x2="W - R" :y1="t.y" :y2="t.y" class="gl" />
                <text :x="L - 6" :y="t.y + 4" text-anchor="end" font-size="11" class="ax">{{ fmt(t.v) }}</text>
            </g>
            <g v-for="(c, i) in chart.cols" :key="i" tabindex="0" role="img" :aria-label="aria(i)" @mouseenter="hover = i" @click="hover = i" @focus="hover = i" @blur="hover = -1">
                <rect :x="c.x" :y="0" :width="c.w" :height="H - B" :class="['hit', { on: hover === i }]" />
                <rect v-for="(p, j) in c.parts" :key="j" :x="c.bx" :y="p.y" :width="c.bw" :height="p.h" :fill="p.color" />
                <rect v-if="i === mark && c.parts.length" :x="c.bx - 1.5" :y="c.top - 1.5" :width="c.bw + 3" :height="T + (H - T - B) - c.top + 1.5" fill="none" class="mk" />
                <text v-if="c.show" :x="c.x + c.w / 2" :y="H - 5" text-anchor="middle" font-size="10" class="ax">{{ c.label }}</text>
            </g>
        </svg>
        <div v-if="tip" class="tipbox" :style="tip.side">
            <b>{{ tip.label }}</b>
            <span v-for="r in tip.rows" :key="r.label"><i :style="{ background: r.color }" />{{ r.label }}<em>{{ fmt(r.v) }}</em></span>
            <span class="sum">รวม<em>{{ fmt(tip.sum) }} {{ unit }}</em></span>
        </div>
    </div>
</template>

<style scoped>
.dstack { position: relative; height: 170px; }
.dstack > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.dstack g:focus { outline: none; }
.gl { stroke: var(--dgrid, var(--u-grid, rgba(0, 0, 0, 0.08))); }
.ax { fill: var(--dlab, var(--color-muted, #8a8476)); }
.hit { fill: transparent; }
.hit.on { fill: var(--dhover, var(--u-hover, rgba(0, 0, 0, 0.05))); }
.mk { stroke: var(--dmark, var(--color-ink, #16150f)); stroke-width: 1.5; stroke-dasharray: 3 2; }
.tipbox { position: absolute; top: 0; z-index: 1; display: grid; gap: 3px; white-space: nowrap; padding: 8px 11px; border-radius: 10px; background: var(--u-tip, #111110); color: #fff; font-size: 12px; pointer-events: none; }
.tipbox span { display: flex; align-items: center; gap: 7px; }
.tipbox i { width: 9px; height: 9px; border-radius: 3px; flex: none; }
.tipbox em { margin-left: auto; padding-left: 12px; font-style: normal; font-weight: 700; font-variant-numeric: tabular-nums; }
.tipbox .sum { margin-top: 2px; padding-top: 4px; border-top: 1px solid rgba(255, 255, 255, 0.2); }
</style>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { HOURS, nowIdx } from '@/dashboard/hotspots';

// กราฟแท่งรายชั่วโมง 08–20 น. (13 ช่อง) วาด SVG เอง · แท่งของชั่วโมงปัจจุบันเน้นสีทอง
const props = defineProps({
    values: { type: Array, required: true },
    unit: { type: String, default: '' },
    theme: { type: String, default: 'light' }, // light | dark | holo
});

const el = ref(null);
const W = ref(0);
const H = ref(0);
let ro;
onMounted(() => {
    ro = new ResizeObserver(() => {
        W.value = el.value?.clientWidth ?? 0;
        H.value = el.value?.clientHeight ?? 0;
    });
    ro.observe(el.value);
});
onBeforeUnmount(() => ro?.disconnect());

const T = computed(() =>
    props.theme === 'holo'
        ? { hi: '#38d6ff', bar: 'rgba(70,140,230,.55)', grid: 'rgba(120,180,255,.14)', lab: '#86a9d8' }
        : props.theme === 'dark'
          ? { hi: '#ffc40c', bar: '#5d5852', grid: 'rgba(255,255,255,.08)', lab: '#9a948b' }
          : { hi: '#ffc40c', bar: '#2a2823', grid: 'rgba(0,0,0,.08)', lab: '#8a8476' },
);

const L = 34, Rr = 4, Tp = 8, B = 22;
const chart = computed(() => {
    if (!W.value) return null;
    const data = props.values, now = nowIdx();
    const max = Math.max(...data) * 1.12 || 1, bw = (W.value - L - Rr) / data.length, ih = H.value - Tp - B;
    return {
        grid: [0, 0.5, 1].map((f) => ({ y: Tp + ih * (1 - f), label: Math.round(max * f) })),
        bars: data.map((v, i) => {
            const bh = (ih * v) / max, x = L + i * bw + bw * 0.16;
            return { x, y: H.value - B - bh, w: bw * 0.68, h: bh, hi: i === now, tip: `${HOURS[i]}:00 · ${v}${props.unit}`, label: i % (W.value < 340 ? 3 : 2) === 0 ? HOURS[i] : null, lx: x + bw * 0.34 };
        }),
    };
});
</script>

<template>
    <div ref="el" class="fig">
        <svg v-if="chart" :viewBox="`0 0 ${W} ${H}`" role="img" aria-label="กราฟรายชั่วโมง">
            <g v-for="g in chart.grid" :key="g.label + '-' + g.y">
                <line :x1="L" :x2="W - Rr" :y1="g.y" :y2="g.y" :stroke="T.grid" />
                <text :x="L - 6" :y="g.y + 4" text-anchor="end" font-size="11" :fill="T.lab">{{ g.label }}</text>
            </g>
            <g v-for="(b, i) in chart.bars" :key="i">
                <rect :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="2" :fill="b.hi ? T.hi : T.bar" class="transition-all duration-500">
                    <title>{{ b.tip }}</title>
                </rect>
                <text v-if="b.label" :x="b.lx" :y="H - 6" text-anchor="middle" font-size="11" :fill="T.lab">{{ b.label }}</text>
            </g>
        </svg>
    </div>
</template>

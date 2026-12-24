<script setup>
import { computed, ref } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';
import GroupedBars from '@/dashboard/GroupedBars.vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { fmt } from '@/dashboard/hotspots';
import { styleOf } from '@/dashboard/locationStyle';
import { monthOptions, useHistory } from '@/dashboard/useHistory';

// หน้าต่าง "สถิติระบบ LibRoom": โครงเดียวกับเมนูสถิติการเข้าใช้งานของ LibRoom (ผู้ใช้ส่งภาพ 2026-12-21) ปรับเป็นธีมแดชบอร์ด
// การ์ดยอดรวม+อาคาร · แนวโน้มรายเดือน (เฉพาะปีนี้) · เดือนนี้เทียบเดือนก่อน · สัดส่วนอาคาร · จัดอันดับโซน
// ทุกตัวเลข/กราฟขยับ (นับจาก 0 เมื่อเห็น · สลับรายเดือน/รายปี หรือเลือกช่วงอื่นแล้วไหลไปค่าใหม่ จึงห้ามใส่ :key ตาม period)
// ยอดรวมเท่านั้น ไม่แยกตามหมุด · สีประจำอาคารมาจาก locationStyle.js
// โหมดโฮโลแกรม (holo): พื้นน้ำเงินเข้ม + สีอาคารชุดที่เลือกไว้สำหรับพื้นเข้ม (locationStyle.js) · สีอื่นเป็นตัวแปร --u-* / --color-* ท้ายไฟล์
const props = defineProps({ usage: { type: Object, required: true }, holo: { type: Boolean, default: false } });
const emit = defineEmits(['close']);

const period = ref('month');
// ดูย้อนหลัง (ผู้ใช้ตกลง 2026-12-23): รายเดือน = 3 เดือนล่าสุด · รายปี = ปีนี้ / ปีก่อน (ปีปฏิทิน ม.ค.–ธ.ค.) · u = ข้อมูลชุดที่แสดงอยู่
const { month: picked, view: u, loading, error } = useHistory('libroom', () => props.usage, 3);
const nowKey = computed(() => props.usage.month);
const isNow = computed(() => u.value.month === nowKey.value); // ข้อมูลชุดที่แสดงคือเดือนนี้/ปีนี้
const options = computed(() => {
    if (period.value === 'month') return monthOptions(nowKey.value, 3);
    const y = Number(nowKey.value.slice(0, 4));
    return [{ key: nowKey.value, label: `ปี ${y + 543}` }, { key: `${y - 1}-12`, label: `ปี ${y + 542}` }];
});
function setPeriod(p) {
    period.value = p;
    picked.value = nowKey.value; // สลับรายเดือน/รายปี แล้วเริ่มที่เดือนนี้/ปีนี้
}

const PREV = computed(() => (props.holo ? '#a3b4d2' : '#cfc8b8')); // เดือนก่อน = เทาจาง
const locations = computed(() => u.value.locations.map((l) => ({ ...l, short: styleOf(l).short, color: styleOf(l)[props.holo ? 'holo' : 'color'] })));
const periods = [['month', 'รายเดือน'], ['year', 'รายปี']];
const rangeText = computed(() =>
    period.value === 'month' ? (isNow.value ? `เดือนนี้ (${u.value.monthText})` : u.value.monthText) : isNow.value ? `ปีนี้ (${u.value.yearText})` : u.value.yearText,
);

const add = (a, b) => a + b;
const pick = (z) => (period.value === 'month' ? z.monthly[u.value.current] : z.monthly.reduce(add, 0));
const byLoc = computed(() =>
    locations.value.map((l) => {
        const zones = u.value.zones.filter((z) => z.loc === l.id);
        return { ...l, total: zones.map(pick).reduce(add, 0), monthly: u.value.months.map((_, i) => zones.reduce((a, z) => a + z.monthly[i], 0)) };
    }),
);
const total = computed(() => byLoc.value.reduce((a, l) => a + l.total, 0));

const trendSeries = computed(() => byLoc.value.map((l) => ({ label: l.title, color: l.color, data: l.monthly })));
const momSeries = computed(() => [
    { label: u.value.mom.previous, color: PREV.value, data: u.value.locations.map((l) => l.previous) },
    { label: u.value.mom.current, color: locations.value.map((l) => l.color), data: u.value.locations.map((l) => l.current) },
]);
const asOf = computed(() => new Date(u.value.fetchedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }));
const num = (n) => n.toLocaleString('th-TH', { maximumFractionDigits: 1 });
const delta = (l) => {
    if (!l.previous) return { mark: l.current ? 'ใหม่' : '–', v: null, cls: 'text-muted' };
    const d = ((l.current - l.previous) / l.previous) * 100;
    return d === 0 ? { mark: '', v: 0, cls: 'text-muted' } : { mark: d > 0 ? '▲ ' : '▼ ', v: Math.abs(d), cls: d > 0 ? 'up' : 'down' };
};

// โดนัท: วงรอบ 100 หน่วย เว้นช่อง 0.6 ระหว่างชิ้น
const RAD = 100 / (2 * Math.PI);
const donutEl = ref(null);
const pcts = computed(() => byLoc.value.map((l) => (total.value ? (l.total / total.value) * 100 : 0)));
const shownPct = useTweenedList(() => pcts.value, 1100, useInView(donutEl, 0.5));
const arcs = computed(() => {
    let at = 0;
    return byLoc.value.map((l, i) => {
        const pct = shownPct.value[i], len = Math.max(pct - 0.6, pct ? 0.4 : 0);
        const a = { ...l, pct: pcts.value[i], dash: `${len} ${100 - len}`, off: 25 - at }; // ชิ้น + ช่องว่างต้องรวมเป็น 100 พอดี ไม่งั้นจุดเริ่มเพี้ยน
        at += pct;
        return a;
    });
});
const ranking = computed(() =>
    u.value.zones
        .map((z) => ({ id: z.id, title: z.title, v: pick(z), loc: locations.value.find((l) => l.id === z.loc) }))
        .sort((a, b) => b.v - a.v),
);
// ความยาวแท่งเป็นสัดส่วนของอันดับ 1 เก็บตามลำดับโซนเดิม (ไม่ใช่ตามอันดับ) ตอนสลับช่วงเวลาแท่งจะไหลถูกตัว
const rankEl = ref(null);
const widths = useTweenedList(() => u.value.zones.map((z) => (pick(z) / (ranking.value[0].v || 1)) * 100), 1000, useInView(rankEl, 0.15));
const widthOf = (id) => `${widths.value[u.value.zones.findIndex((z) => z.id === id)]}%`;
</script>

<template>
    <Modal exportable title="สถิติระบบ LibRoom" :width="`max-w-6xl usage-modal${holo ? ' holo' : ''}`" @close="emit('close')">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <p><b>สถิติการเข้าใช้งาน · {{ period === 'month' ? u.monthText : u.yearText }}</b> <span class="text-muted">· หน่วย: {{ u.unit }}</span></p>
            <div class="flex flex-wrap items-center gap-2">
                <div class="grp" role="group" aria-label="ช่วงเวลา">
                    <button v-for="p in periods" :key="p[0]" type="button" :aria-pressed="period === p[0]" :disabled="loading" @click="setPeriod(p[0])">{{ p[1] }}</button>
                </div>
                <span class="sel">
                    <select v-model="picked" :disabled="loading" :aria-label="period === 'month' ? 'เลือกเดือน' : 'เลือกปี'">
                        <option v-for="o in options" :key="o.key" :value="o.key">{{ o.label }}</option>
                    </select>
                    <Icon :name="loading ? 'refresh' : 'calendar'" :class="{ 'animate-spin': loading }" />
                </span>
            </div>
        </div>
        <p v-if="error" class="mt-2 text-sm text-[var(--u-down)]">{{ error }}</p>

            <div class="mt-4 grid gap-4 transition-opacity" :class="{ 'opacity-60': loading }">
                <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div class="sum" :style="{ '--c': holo ? '#4dff9a' : 'var(--color-ok)' }"><span><i />รวมทุกพื้นที่</span><b><AnimatedNumber :value="total" /></b><small>{{ u.unit }}</small></div>
                    <div v-for="l in byLoc" :key="l.id" class="sum" :style="{ '--c': l.color }"><span><i />{{ l.title }}</span><b><AnimatedNumber :value="l.total" /></b><small>{{ u.unit }}</small></div>
                </div>

                <Transition name="grow">
                <div v-if="period === 'year'" class="grow-wrap"><section class="box">
                    <h3>แนวโน้มรายเดือน</h3>
                    <p class="sub">{{ rangeText }} · เทียบแต่ละอาคาร · ชี้ที่แท่งเพื่อดูตัวเลข</p>
                    <div class="leg"><span v-for="l in locations" :key="l.id"><i :style="{ background: l.color }" />{{ l.title }}</span></div>
                    <GroupedBars :labels="u.months" :series="trendSeries" :unit="u.unit" total name="แนวโน้มผู้เข้าใช้งานรายเดือน แยกตามอาคาร" />
                </section></div>
                </Transition>

                <div class="grid gap-4 lg:grid-cols-2">
                    <section class="box">
                        <h3>{{ isNow ? 'เดือนนี้เทียบเดือนก่อน' : `${u.monthText} เทียบเดือนก่อน` }}</h3>
                        <p class="sub"><b class="chip">{{ u.mom.current }} เทียบ {{ u.mom.previous }}</b> {{ isNow ? 'ช่วงวันเดียวกัน' : 'ทั้งเดือน' }}</p>
                        <div class="leg"><span><i :style="{ background: PREV }" />เดือนก่อน (แท่งซ้าย)</span><span>{{ isNow ? 'เดือนนี้' : 'เดือนที่เลือก' }} (แท่งขวา · สีอาคาร)</span></div>
                        <GroupedBars class="!h-[210px]" :labels="locations.map((l) => l.short)" :series="momSeries" :unit="u.unit" name="เดือนนี้เทียบเดือนก่อน แยกตามอาคาร" />
                        <ul class="lines">
                            <li v-for="l in locations" :key="l.id">
                                <i :style="{ background: l.color }" /><span>{{ l.short }}</span>
                                <span class="text-muted"><AnimatedNumber :value="l.previous" /> → <b class="text-ink"><AnimatedNumber :value="l.current" /></b></span><b class="pc" :class="delta(l).cls">{{ delta(l).mark }}<template v-if="delta(l).v !== null"><AnimatedNumber :value="delta(l).v" :decimals="1" />%</template></b>
                            </li>
                        </ul>
                    </section>

                    <section class="box">
                        <h3>สัดส่วนตามอาคาร</h3>
                        <p class="sub"><b class="chip">{{ rangeText }}</b></p>
                        <div ref="donutEl" class="donut">
                            <svg viewBox="0 0 42 42" role="img" :aria-label="`สัดส่วนตามอาคาร: ${arcs.map((a) => `${a.title} ${num(a.pct)}%`).join(', ')}`">
                                <circle cx="21" cy="21" :r="RAD" fill="none" :style="{ stroke: 'var(--color-soft)' }" stroke-width="6" />
                                <circle v-for="a in arcs" :key="a.id" cx="21" cy="21" :r="RAD" fill="none" :stroke="a.color" stroke-width="6" :stroke-dasharray="a.dash" :stroke-dashoffset="a.off"><title>{{ a.title }}: {{ fmt(a.total) }} {{ u.unit }} ({{ num(a.pct) }}%)</title></circle>
                            </svg>
                            <div><b><AnimatedNumber :value="total" /></b><small>{{ u.unit }}</small></div>
                        </div>
                        <ul class="lines">
                            <li v-for="a in arcs" :key="a.id"><i :style="{ background: a.color }" /><span>{{ a.title }}</span><b><AnimatedNumber :value="a.total" /></b><span class="pc text-muted"><AnimatedNumber :value="a.pct" :decimals="1" />%</span></li>
                        </ul>
                    </section>
                </div>

                <section class="box">
                    <h3>จัดอันดับโซน</h3>
                    <p class="sub"><b class="chip">{{ rangeText }}</b> เรียงจากมากไปน้อย · สีตามอาคาร</p>
                    <div class="leg"><span v-for="l in locations" :key="l.id"><i :style="{ background: l.color }" />{{ l.title }}</span></div>
                    <ol ref="rankEl"><TransitionGroup name="rank" tag="div" class="rank">
                        <li v-for="r in ranking" :key="r.id" :title="`${r.loc.title}: ${fmt(r.v)} ${u.unit}`">
                            <span>{{ r.title }}</span><i><i :style="{ width: widthOf(r.id), background: r.loc.color }" /></i><b><AnimatedNumber :value="r.v" /></b>
                        </li>
                    </TransitionGroup></ol>
                </section>
            </div>

        <p class="mt-4 text-xs text-muted">นับเฉพาะผู้ที่เช็คอิน · 1 คน ต่อ 1 ห้อง ต่อ 1 วัน นับเป็น 1 · ข้อมูล ณ {{ asOf }} น.<template v-if="u.stale"> (ตอนนี้ติดต่อ LibRoom ไม่ได้ แสดงข้อมูลล่าสุดที่มี)</template></p>
    </Modal>
</template>

<style scoped>
.grp { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--color-soft); }
.grp button { min-height: 40px; padding: 0 16px; border-radius: 9px; transition: background 0.15s; }
.grp button:hover:not([aria-pressed='true']) { background: var(--u-on-hover); }
.grp button[aria-pressed='true'] { background: var(--u-on); color: var(--u-on-text); box-shadow: var(--u-glow); font-weight: 700; }
.grp button:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 1px; }
.sel { position: relative; display: block; }
.sel select { min-width: 170px; min-height: 48px; padding: 0 40px 0 14px; border-radius: 12px; background: var(--color-soft); color: var(--color-ink); font-weight: 700; appearance: none; cursor: pointer; }
.sel select:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 1px; }
.sel :deep(svg) { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--color-muted); }
.sum { padding: 12px 10px; border-radius: 14px; border-top: 4px solid var(--c); background: var(--color-soft); text-align: center; }
.sum span { display: block; font-size: 13px; color: var(--color-muted); }
.sum i { display: none; }
.sum b { display: block; font-size: 30px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.sum small { font-size: 12px; color: var(--color-muted); }
.box { min-width: 0; padding: 16px; border: 1px solid var(--u-line); border-radius: 14px; background: var(--u-box); }
.box h3 { font-size: 16px; font-weight: 700; }
.sub { margin: 2px 0 10px; font-size: 13px; color: var(--color-muted); }
.chip { display: inline-block; margin-right: 4px; padding: 2px 10px; border-radius: 99px; background: var(--u-chip); color: var(--color-ink); font-size: 12px; }
.leg { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-bottom: 10px; font-size: 12px; color: var(--color-muted); }
.leg span { display: inline-flex; align-items: center; gap: 6px; }
.leg i, .lines i { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.lines { display: grid; gap: 7px; margin-top: 12px; font-size: 14px; }
.lines li { display: flex; align-items: center; gap: 8px; font-variant-numeric: tabular-nums; }
.lines li > span:nth-child(2) { flex: 1; min-width: 0; }
.up { color: var(--u-up); }
.down { color: var(--u-down); }
.pc { min-width: 72px; text-align: right; }
.donut { position: relative; width: 210px; margin: 0 auto; padding-top: 14px; }
.donut > div { position: absolute; inset: 14px 0 0; display: grid; place-content: center; text-align: center; }
.donut b { font-size: 24px; line-height: 1.1; }
.donut small { font-size: 12px; color: var(--color-muted); }
.rank { display: grid; gap: 8px; font-size: 13px; }
.rank li { display: grid; grid-template-columns: minmax(0, 15em) minmax(0, 1fr) 46px; align-items: center; gap: 10px; }
.rank li > span { text-align: right; }
.rank li > i { display: block; height: 16px; }
.rank li > i > i { display: block; height: 100%; border-radius: 0 4px 4px 0; }
.rank li > b { font-variant-numeric: tabular-nums; }
/* แนวโน้มรายเดือน: กางออก/พับเมื่อสลับช่วงเวลา · อันดับโซน: แถวเลื่อนสลับที่ */
.grow-wrap { display: grid; grid-template-rows: 1fr; }
.grow-wrap > .box { overflow: hidden; }
.grow-enter-active, .grow-leave-active { transition: grid-template-rows 0.45s ease, opacity 0.45s ease; }
.grow-enter-from, .grow-leave-to { grid-template-rows: 0fr; opacity: 0; }
.grow-enter-from > .box, .grow-leave-to > .box { min-height: 0; }
.rank-move { transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1); }
@media (prefers-reduced-motion: reduce) {
    .grow-enter-active, .grow-leave-active, .rank-move { transition: none; }
}
@media (max-width: 640px) {
    .sum { padding-inline: 4px; }
    .sum span { font-size: 12px; }
    .rank li { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 8px; }
    .rank li > span { text-align: left; }
    .rank li > i { grid-column: 1 / -1; grid-row: 2; height: 10px; }
}
</style>

<!-- ไม่ scoped: กล่อง .modal-box เป็นของ Modal.vue · ทับตัวแปรสีเฉพาะในหน้าต่างนี้ ไม่กระทบ modal อื่น -->
<style>
.usage-modal {
    --u-line: rgba(22, 21, 15, 0.1);
    --u-box: transparent;
    --u-grid: rgba(22, 21, 15, 0.09);
    --u-hover: rgba(22, 21, 15, 0.045);
    --u-tip: #111110;
    --u-tip-line: transparent;
    --u-chip: #fff3c9;
    --u-on: #ffc40c;
    --u-on-text: #111;
    --u-on-hover: rgba(255, 196, 12, 0.22);
    --u-glow: none;
    --u-up: #1a7f50;
    --u-down: #c0392b;
}
.usage-modal.holo {
    --color-ink: #e3f2ff;
    --color-muted: #b4cdef;
    --color-line: rgba(110, 180, 255, 0.22);
    --color-soft: rgba(40, 100, 190, 0.22);
    --u-line: rgba(110, 180, 255, 0.22);
    --u-grid: rgba(110, 180, 255, 0.16);
    --u-hover: rgba(56, 214, 255, 0.1);
    --u-tip: rgba(4, 16, 44, 0.97);
    --u-tip-line: rgba(80, 160, 255, 0.45);
    --u-chip: rgba(56, 214, 255, 0.16);
    --u-on: #38d6ff;
    --u-on-text: #04122e;
    --u-on-hover: rgba(56, 214, 255, 0.25);
    --u-glow: 0 0 14px rgba(56, 214, 255, 0.5);
    --u-up: #63e0a5;
    --u-down: #ffa3a3;
    color-scheme: dark;
    border-color: rgba(110, 180, 255, 0.3);
    background:
        linear-gradient(90deg, transparent, #38d6ff, transparent) 50% 0/72% 1px no-repeat,
        radial-gradient(120% 90% at 0% 100%, rgba(56, 214, 255, 0.14), transparent 62%),
        linear-gradient(160deg, rgba(150, 210, 255, 0.16), rgba(150, 210, 255, 0) 42%),
        rgba(9, 30, 74, 0.34);
    -webkit-backdrop-filter: blur(24px);
    backdrop-filter: blur(24px); /* ใสเท่าแผงขวา (34%) แต่เบลอมากกว่า เพราะหน้าต่างทับหมุด/ตัวเลขด้านหลัง */
    box-shadow: 0 0 40px rgba(56, 170, 255, 0.22), inset 0 1px 0 rgba(170, 230, 255, 0.1);
}
:has(> .usage-modal.holo) { background-color: rgba(4, 14, 40, 0.4); }
/* การ์ด/กล่องกราฟหน้าตาเดียวกับการ์ด KPI และแผงขวาของหน้าแรก: ขอบบาง + เส้นบนเรืองแสงไล่สี + แสงมุมล่างซ้าย + จุดสี */
.usage-modal.holo .sum,
.usage-modal.holo .box {
    border: 1px solid rgba(110, 180, 255, 0.22);
    background:
        linear-gradient(90deg, transparent, var(--c, #38d6ff), transparent) 50% 0/72% 1px no-repeat,
        radial-gradient(120% 90% at 0% 100%, color-mix(in srgb, var(--c, #38d6ff) var(--u-corner, 17%), transparent), transparent 62%),
        linear-gradient(160deg, rgba(150, 210, 255, 0.16), rgba(150, 210, 255, 0) 42%),
        rgba(9, 30, 74, 0.34);
    box-shadow: 0 0 26px rgba(56, 170, 255, 0.14), inset 0 1px 0 rgba(170, 230, 255, 0.1);
    text-shadow: 0 1px 2px rgba(0, 10, 40, 0.6);
}
.usage-modal.holo .box { --u-corner: 7%; } /* กล่องใหญ่ แสงมุมอ่อนกว่า ไม่กวนแท่งกราฟ */
.usage-modal.holo .sum i { display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c), 0 0 2px var(--c); vertical-align: 1px; }
/* fade เปิด/ปิด: ถ้าจางทั้งชั้นนอก เบราว์เซอร์จะไม่เบลอจนกว่า fade จบ (เห็นหมุดคมแวบหนึ่ง) → จางพื้นดำกับกล่องแยกกัน */
@media (prefers-reduced-motion: no-preference) {
    .modal-enter-active:has(> .usage-modal.holo), .modal-leave-active:has(> .usage-modal.holo) { transition: background-color 0.25s ease; }
    .modal-enter-from:has(> .usage-modal.holo), .modal-leave-to:has(> .usage-modal.holo) { opacity: 1; background-color: transparent; }
    .modal-enter-active > .usage-modal.holo, .modal-leave-active > .usage-modal.holo { transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.21, 1.02, 0.73, 1); }
    .modal-enter-from > .usage-modal.holo, .modal-leave-to > .usage-modal.holo { opacity: 0; }
}
</style>

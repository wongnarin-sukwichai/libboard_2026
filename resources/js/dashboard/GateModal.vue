<script setup>
import { computed, ref } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';
import DailyStack from '@/dashboard/DailyStack.vue';
import GroupedBars from '@/dashboard/GroupedBars.vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { gateSeries } from '@/dashboard/hotspots';
import { monthOptions, useHistory } from '@/dashboard/useHistory';

// หน้าต่าง "สถิติผู้เข้าใช้" จากระบบประตู (ปุ่มในแผง 2A · ผู้ใช้ตกลง 2026-12-24)
// โครงและสีตามหน้าต่าง LibRoom (คลาส .usage-modal ใน UsageModal.vue): [รายเดือน | รายปี] + เลือก 3 เดือนล่าสุด / ปีนี้–ปีก่อน (ปีปฏิทิน)
// รายเดือน = แท่งรายวันซ้อนสีอาคาร · รายปี = แท่งรายเดือนแยกอาคาร · ยอดรวมทุกอาคาร "รวม MSU Space"
// ทุกตัวเลข/กราฟขยับ (สลับช่วงแล้วไหลไปค่าใหม่ จึงห้ามใส่ :key ตามช่วง)
const props = defineProps({ current: { type: Object, required: true }, holo: { type: Boolean, default: false } });
const emit = defineEmits(['close']);

const period = ref('month');
const { month: picked, view: g, loading, error } = useHistory('gate', () => props.current, 3);
const nowKey = computed(() => props.current.month);
const isNow = computed(() => g.value.month === nowKey.value);
const options = computed(() => {
    if (period.value === 'month') return monthOptions(nowKey.value, 3);
    const y = Number(nowKey.value.slice(0, 4));
    return [{ key: nowKey.value, label: `ปี ${y + 543}` }, { key: `${y - 1}-12`, label: `ปี ${y + 542}` }];
});
function setPeriod(p) {
    period.value = p;
    picked.value = nowKey.value;
}
const periods = [['month', 'รายเดือน'], ['year', 'รายปี']];

const theme = computed(() => (props.holo ? 'holo' : 'light'));
const daily = computed(() => gateSeries(g.value, 'daily', theme.value));
const monthly = computed(() => gateSeries(g.value, 'monthly', theme.value));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const byGate = computed(() => (period.value === 'month' ? daily : monthly).value.map((s) => ({ ...s, total: sum(s.data) })));
const total = computed(() => sum(byGate.value.map((s) => s.total)));
const rangeText = computed(() =>
    period.value === 'month' ? (isNow.value ? `เดือนนี้ (${g.value.monthText})` : g.value.monthText) : isNow.value ? `ปีนี้ (${g.value.yearText})` : g.value.yearText,
);
// เฉลี่ยต่อวัน (รายเดือน) · วันที่คนเข้ามากที่สุด
const avg = computed(() => (g.value.days.length ? Math.round(sum(byGate.value.map((s) => s.total)) / g.value.days.length) : 0));
const busiest = computed(() => {
    const per = g.value.days.map((_, i) => sum(daily.value.map((s) => s.data[i] ?? 0)));
    const max = Math.max(0, ...per);
    return max ? { day: g.value.days[per.indexOf(max)], v: max } : null;
});

// สัดส่วนตามอาคาร: แท่งแนวนอนยาวตามสัดส่วน
const shareEl = ref(null);
const pcts = computed(() => byGate.value.map((s) => (total.value ? (s.total / total.value) * 100 : 0)));
const widths = useTweenedList(() => pcts.value, 1000, useInView(shareEl, 0.3));
const asOf = computed(() => new Date(g.value.fetchedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }));
</script>

<template>
    <Modal exportable title="สถิติผู้เข้าใช้ (ระบบประตู)" :width="`max-w-6xl usage-modal${holo ? ' holo' : ''}`" @close="emit('close')">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <p><b>ผู้เข้าใช้ห้องสมุด · {{ period === 'month' ? g.monthText : g.yearText }}</b> <span class="text-muted">· หน่วย: คน (ยอดเข้า)</span></p>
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
                <div class="sum" :style="{ '--c': holo ? '#4dff9a' : 'var(--color-ok)' }"><span><i />รวมทุกอาคาร</span><b><AnimatedNumber :value="total" /></b><small>คน</small></div>
                <div v-for="s in byGate" :key="s.label" class="sum" :style="{ '--c': s.color }"><span><i />{{ s.label }}</span><b><AnimatedNumber :value="s.total" /></b><small>คน</small></div>
            </div>

            <section class="box">
                <template v-if="period === 'month'">
                    <h3>ผู้เข้าใช้รายวัน</h3>
                    <p class="sub">
                        <b class="chip">{{ rangeText }}</b> ซ้อนสีตามอาคาร · ชี้ที่แท่งเพื่อดูตัวเลข
                        · เฉลี่ยวันละ <b><AnimatedNumber :value="avg" /></b> คน<template v-if="busiest"> · มากที่สุดวันที่ {{ busiest.day }} (<AnimatedNumber :value="busiest.v" /> คน)</template>
                    </p>
                    <div class="leg"><span v-for="s in daily" :key="s.label"><i :style="{ background: s.color }" />{{ s.label }}</span></div>
                    <DailyStack class="!h-[260px]" :labels="g.days" :series="daily" :mark="isNow ? g.days.length - 1 : -1" />
                </template>
                <template v-else>
                    <h3>ผู้เข้าใช้รายเดือน</h3>
                    <p class="sub"><b class="chip">{{ rangeText }}</b> เทียบแต่ละอาคาร · ชี้ที่แท่งเพื่อดูตัวเลข</p>
                    <div class="leg"><span v-for="s in monthly" :key="s.label"><i :style="{ background: s.color }" />{{ s.label }}</span></div>
                    <GroupedBars :labels="g.months" :series="monthly" unit="คน" total name="ผู้เข้าใช้รายเดือน แยกตามอาคาร" />
                </template>
            </section>

            <section class="box">
                <h3>สัดส่วนตามอาคาร</h3>
                <p class="sub"><b class="chip">{{ rangeText }}</b></p>
                <ul ref="shareEl" class="share">
                    <li v-for="(s, i) in byGate" :key="s.label">
                        <span>{{ s.label }}</span><i><i :style="{ width: `${widths[i]}%`, background: s.color }" /></i><b><AnimatedNumber :value="s.total" /></b><span class="text-muted"><AnimatedNumber :value="pcts[i]" :decimals="1" />%</span>
                    </li>
                </ul>
            </section>
        </div>

        <p class="mt-4 text-xs text-muted">นับคนเข้าที่ประตูทุกอาคาร (รวม MSU Space) · 1 ครั้งที่ผ่านประตู = 1 · วันที่ผ่านไปแล้วเก็บไว้ในระบบ ไม่ดึงซ้ำ · ข้อมูล ณ {{ asOf }} น.<template v-if="g.stale"> (ตอนนี้ติดต่อระบบประตูไม่ได้ แสดงข้อมูลล่าสุดที่มี)</template></p>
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
.leg i { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.share { display: grid; gap: 10px; font-size: 14px; }
.share li { display: grid; grid-template-columns: minmax(0, 9em) minmax(0, 1fr) 70px 60px; align-items: center; gap: 10px; font-variant-numeric: tabular-nums; }
.share li > i { display: block; height: 16px; }
.share li > i > i { display: block; height: 100%; border-radius: 0 4px 4px 0; }
.share li > b, .share li > span:last-child { text-align: right; }
@media (max-width: 640px) {
    .sum { padding-inline: 4px; }
    .sum span { font-size: 12px; }
    .share li { grid-template-columns: minmax(0, 1fr) auto auto; }
    .share li > i { grid-column: 1 / -1; grid-row: 2; height: 10px; }
}
</style>

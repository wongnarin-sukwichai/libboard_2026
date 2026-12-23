<script setup>
import { computed, ref } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';
import GroupedBars from '@/dashboard/GroupedBars.vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { fmt } from '@/dashboard/hotspots';
import { TODAY_PARTS, usePersonnelYears } from '@/dashboard/usePersonnel';

// หน้าต่าง "สถิติงานบุคคล" (ปุ่มในแท็บ "บุคคล" ของ 2C · ผู้ใช้ตกลง 2026-12-23): จัดตามเมนู "สถิติ" ของ LibWork
// เลือกปีงบ (ปีงบนี้ + ก่อนหน้า 2 ปี) · วันนี้ (เฉพาะปีงบนี้) → การ์ด 7 ใบ → วันลารายเดือน + โดนัทประเภทลา → สาย/OT รายเดือน → เทียบกลุ่มงาน + บุคลากรแยกประเภท
// ยอดรวมเท่านั้น · กลุ่มงานที่มีน้อยกว่า 3 คนถูกตัดที่ server แล้ว (PDPA) · สีตามโหมด (.usage-modal / .holo เหมือนหน้าต่างสถิติอื่น)
const props = defineProps({ current: { type: Object, required: true }, holo: { type: Boolean, default: false } });
const emit = defineEmits(['close']);

const { fy, shown, cache, loading, error } = usePersonnelYears(() => props.current);
const s = computed(() => (shown.value === props.current.fiscal_year ? props.current : cache[shown.value]));
const t = computed(() => s.value.totals);
const isNow = computed(() => s.value.fiscal_year === props.current.fiscal_year);

const shortMonth = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
const dateText = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
const dec = (v) => (v % 1 ? 1 : 0);

// วันนี้
const parts = computed(() => {
    const d = s.value.today, v = { ontime: Math.max(0, d.present - d.late), late: d.late, leave: d.leave, duty: d.duty };
    return TODAY_PARTS.map(([k, label, color]) => ({ k, label, color, v: v[k], pct: d.total ? (v[k] / d.total) * 100 : 0 }));
});
const segW = useTweenedList(() => parts.value.map((p) => p.pct), 900);

// การ์ดยอดรวม
const cards = computed(() => (t.value ? [
    ['วันทำการที่ผ่านมา', t.value.workdays, 'วัน', '#8a97b5'],
    ['มาปฏิบัติงาน', t.value.present_days, 'คน-วัน', '#2fbf71'],
    ['สาย', t.value.late_count, 'ครั้ง', '#f0a020'],
    ['ไม่ลงเวลา', t.value.absent_days, 'คน-วัน', '#e66b6b'],
    ['ลา', t.value.leave_total, 'วัน', '#8c9bff'],
    ['ไปราชการ', t.value.duty_days, 'วัน', '#38bdf8'],
    ['OT', t.value.ot_hours, 'ชม.', '#d08bff'],
] : []));

// วันลารายเดือน
const LEAVE = [['sick', 'ลาป่วย', '#e66b6b'], ['personal', 'ลากิจ', '#f0a020'], ['vacation', 'ลาพักผ่อน', '#2fbf71'], ['other', 'ลาอื่น ๆ', '#8c9bff']];
const labels = computed(() => s.value.months.map((m) => shortMonth(m.month)));
const leaveSeries = computed(() => [
    ...LEAVE.map(([k, label, color]) => ({ label, color, data: s.value.months.map((m) => m.leave_days[k]) })),
    { label: 'ไปราชการ', color: '#38bdf8', data: s.value.months.map((m) => m.duty_days) },
]);
const leaveEmpty = computed(() => leaveSeries.value.every((x) => x.data.every((v) => !v)));

// โดนัทประเภทลา (วงรอบ 100 หน่วย เว้นช่อง 0.6 ระหว่างชิ้น แบบหน้าต่าง LibRoom)
const RAD = 100 / (2 * Math.PI);
const donutEl = ref(null);
const slices = computed(() => LEAVE.map(([k, label, color]) => ({ k, label, color, v: t.value?.leave_days[k] ?? 0 })));
const pcts = computed(() => slices.value.map((x) => (t.value?.leave_total ? (x.v / t.value.leave_total) * 100 : 0)));
const shownPct = useTweenedList(() => pcts.value, 1100, useInView(donutEl, 0.5));
const arcs = computed(() => {
    let at = 0;
    return slices.value.map((x, i) => {
        const p = shownPct.value[i] ?? 0, len = Math.max(p - 0.6, p ? 0.4 : 0);
        const a = { ...x, pct: pcts.value[i], dash: `${len} ${100 - len}`, off: 25 - at };
        at += p;
        return a;
    });
});

// สาย / OT รายเดือน
const trend = ref('late');
const trendSeries = computed(() => [trend.value === 'late'
    ? { label: 'สาย (ครั้ง)', color: '#f0a020', data: s.value.months.map((m) => m.late_count) }
    : { label: 'OT (ชม.)', color: '#d08bff', data: s.value.months.map((m) => m.ot_hours) }]);

// เทียบกลุ่มงาน (เฉลี่ยต่อคน)
const METRICS = { leave_days: ['วันลา', 'วัน/คน'], late_count: ['สาย', 'ครั้ง/คน'], absent_days: ['ไม่ลงเวลา', 'วัน/คน'], ot_hours: ['OT', 'ชม./คน'] };
const metric = ref('leave_days');
const deptEl = ref(null);
const depts = computed(() => s.value.departments.map((d) => ({ name: d.name, people: d.people, v: d.per_person[metric.value] ?? 0 })).sort((a, b) => b.v - a.v));
const deptW = useTweenedList(() => { const m = Math.max(0.0001, ...depts.value.map((d) => d.v)); return depts.value.map((d) => (d.v / m) * 100); }, 900, useInView(deptEl, 0.15));

// บุคลากรแยกประเภท
const TYPE_COLORS = ['#38d6ff', '#ffc40c', '#2fbf71', '#f0a020', '#d08bff', '#8a97b5', '#e66b6b'];
const typeEl = ref(null);
const typeW = useTweenedList(() => s.value.headcount.by_type.map((r) => (s.value.headcount.total ? (r.count / s.value.headcount.total) * 100 : 0)), 900, useInView(typeEl, 0.15));

const asOf = computed(() => new Date(s.value.fetched_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }));
</script>

<template>
    <Modal title="สถิติงานบุคคล" :width="`max-w-6xl usage-modal pers-modal${holo ? ' holo' : ''}`" @close="emit('close')">
        <section class="box head">
            <div class="min-w-0">
                <p class="eyebrow">Fiscal year</p>
                <h3 class="text-lg">สถิติงานบุคคล ปีงบประมาณ {{ s.fiscal_year }}</h3>
                <p class="sub !mb-0">{{ dateText(s.from) }} – {{ dateText(s.to) }} · ยอดรวมบุคลากรทุกคน ไม่มีข้อมูลรายบุคคล</p>
            </div>
            <label class="pick">
                <span>ปีงบประมาณที่ต้องการดู</span>
                <span class="sel">
                    <select v-model="fy" :disabled="loading" aria-label="ปีงบประมาณที่ต้องการดู">
                        <option v-for="y in current.years" :key="y" :value="y">ปีงบประมาณ {{ y }}</option>
                    </select>
                    <Icon :name="loading ? 'refresh' : 'calendar'" :class="{ 'animate-spin': loading }" />
                </span>
            </label>
        </section>
        <p v-if="error" class="mt-2 text-sm text-[var(--u-down)]">{{ error }}</p>

        <div :class="{ 'opacity-60': loading }">
            <section v-if="isNow" class="box mt-4">
                <div class="flex flex-wrap items-end justify-between gap-2">
                    <div><p class="eyebrow">Today</p><h3>วันนี้</h3><p class="sub !mb-0">{{ new Date(`${s.today.date}T00:00:00`).toLocaleDateString('th-TH', { dateStyle: 'full' }) }}</p></div>
                    <p v-if="s.today.workday" class="now">มาแล้ว <b><AnimatedNumber :value="s.today.present" /></b> / <AnimatedNumber :value="s.today.total" /> คน</p>
                </div>
                <p v-if="!s.today.workday" class="mt-3 text-muted">วันนี้เป็นวันหยุด · ลง OT <AnimatedNumber :value="s.today.ot" /> คน</p>
                <template v-else>
                    <div class="seg mt-3" role="img" :aria-label="parts.map((p) => `${p.label} ${p.v} คน`).join(', ') + ` · ยังไม่ลงเวลา ${s.today.not_checked_in} คน`">
                        <i v-for="(p, i) in parts" :key="p.k" :style="{ width: `${segW[i] ?? 0}%`, background: p.color }" />
                    </div>
                    <ul class="leg mt-3">
                        <li v-for="p in parts" :key="p.k"><i :style="{ background: p.color }" />{{ p.label }} <b><AnimatedNumber :value="p.v" /></b></li>
                        <li><i class="none" />ยังไม่ลงเวลา <b><AnimatedNumber :value="s.today.not_checked_in" /></b></li>
                        <li class="ml-auto">ลง OT <b><AnimatedNumber :value="s.today.ot" /></b> คน</li>
                    </ul>
                </template>
            </section>

            <template v-if="t">
                <h3 class="mt-5 mb-2 font-bold">ยอดรวมปีงบ {{ s.fiscal_year }} ถึง{{ isNow ? 'วันนี้' : 'สิ้นปีงบ' }}</h3>
                <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
                    <div v-for="c in cards" :key="c[0]" class="sum" :style="{ '--c': c[3] }">
                        <span>{{ c[0] }}</span><b><AnimatedNumber :value="c[1]" :decimals="dec(c[1])" /></b><small>{{ c[2] }}</small>
                    </div>
                </div>

                <div class="mt-4 grid gap-4 lg:grid-cols-3">
                    <section class="box lg:col-span-2">
                        <p class="eyebrow">Leave by month</p>
                        <h3>วันลาและไปราชการ รายเดือน</h3>
                        <p class="sub">รวมทุกคน หน่วยวัน · ครึ่งวัน = 0.5</p>
                        <div v-if="leaveEmpty" class="grid h-40 place-items-center text-sm text-muted">ยังไม่มีวันลาหรือไปราชการในปีงบนี้</div>
                        <template v-else>
                            <div class="leg2"><span v-for="x in leaveSeries" :key="x.label"><i :style="{ background: x.color }" />{{ x.label }}</span></div>
                            <GroupedBars class="!h-[260px]" :labels="labels" :series="leaveSeries" unit="วัน" total name="วันลาและไปราชการรายเดือน" />
                        </template>
                    </section>
                    <section class="box">
                        <p class="eyebrow">Leave types</p>
                        <h3>วันลาแยกประเภท</h3>
                        <p class="sub">ทั้งปีงบ · ไม่รวมไปราชการ</p>
                        <div ref="donutEl" class="donut">
                            <svg viewBox="0 0 42 42" role="img" :aria-label="`วันลาแยกประเภท: ${arcs.map((a) => `${a.label} ${fmt(a.v, 1)} วัน`).join(', ')}`">
                                <circle cx="21" cy="21" :r="RAD" fill="none" :style="{ stroke: 'var(--color-soft)' }" stroke-width="6" />
                                <circle v-for="a in arcs" :key="a.k" cx="21" cy="21" :r="RAD" fill="none" :stroke="a.color" stroke-width="6" :stroke-dasharray="a.dash" :stroke-dashoffset="a.off"><title>{{ a.label }}: {{ fmt(a.v, 1) }} วัน</title></circle>
                            </svg>
                            <div><b><AnimatedNumber :value="t.leave_total" :decimals="dec(t.leave_total)" /></b><small>วันลารวม</small></div>
                        </div>
                        <ul class="lines">
                            <li v-for="a in arcs" :key="a.k"><i :style="{ background: a.color }" /><span>{{ a.label }}</span><b><AnimatedNumber :value="a.v" :decimals="dec(a.v)" /></b><span class="pc text-muted"><AnimatedNumber :value="a.pct" :decimals="1" />%</span></li>
                        </ul>
                    </section>
                </div>

                <section class="box mt-4">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div><p class="eyebrow">Monthly trend</p><h3>{{ trend === 'late' ? 'มาสายรายเดือน' : 'OT รายเดือน' }}</h3><p class="sub">รวมทุกคน · หน่วย{{ trend === 'late' ? 'ครั้ง' : 'ชั่วโมง' }}</p></div>
                        <div class="grp" role="group" aria-label="เลือกข้อมูล">
                            <button type="button" :aria-pressed="trend === 'late'" @click="trend = 'late'">สาย</button>
                            <button type="button" :aria-pressed="trend === 'ot'" @click="trend = 'ot'">OT</button>
                        </div>
                    </div>
                    <GroupedBars class="!h-[220px]" :labels="labels" :series="trendSeries" :unit="trend === 'late' ? 'ครั้ง' : 'ชม.'" :name="trend === 'late' ? 'มาสายรายเดือน' : 'OT รายเดือน'" />
                </section>
            </template>
            <p v-else class="box mt-4 text-sm text-muted">ยังไม่มียอดรวมของปีงบนี้</p>

            <div class="mt-4 grid gap-4 lg:grid-cols-2">
                <section v-if="t" class="box">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div><p class="eyebrow">Departments</p><h3>เทียบกลุ่มงาน</h3><p class="sub">{{ METRICS[metric][0] }} เฉลี่ยต่อคน ทั้งปีงบ · เรียงมากไปน้อย</p></div>
                        <div class="grp" role="group" aria-label="เลือกตัวชี้วัด">
                            <button v-for="(m, k) in METRICS" :key="k" type="button" :aria-pressed="metric === k" @click="metric = k">{{ m[0] }}</button>
                        </div>
                    </div>
                    <ul ref="deptEl" class="bars">
                        <li v-for="(d, i) in depts" :key="d.name" :title="`${d.name} (${d.people} คน): ${fmt(d.v, 2)} ${METRICS[metric][1]}`">
                            <span>{{ d.name }} <small>{{ d.people }} คน</small></span>
                            <i class="bar"><i :style="{ width: `${deptW[i] ?? 0}%` }" /></i>
                            <b><AnimatedNumber :value="d.v" :decimals="1" /></b>
                        </li>
                        <li v-if="!depts.length" class="text-sm text-muted">ไม่มีกลุ่มงานที่แสดงได้</li>
                    </ul>
                    <p v-if="s.departments_hidden" class="mt-3 text-xs text-muted">ไม่แสดง {{ s.departments_hidden }} กลุ่มงานที่มีน้อยกว่า {{ current.min_group }} คน (ค่าเฉลี่ยจะกลายเป็นข้อมูลรายบุคคล)</p>
                </section>
                <section class="box">
                    <p class="eyebrow">Headcount</p>
                    <h3>บุคลากรแยกตามประเภท</h3>
                    <p class="sub">ที่ทำงานอยู่วันนี้ · รวม <AnimatedNumber :value="s.headcount.total" /> คน</p>
                    <ul ref="typeEl" class="bars">
                        <li v-for="(r, i) in s.headcount.by_type" :key="r.name">
                            <span><i class="dot" :style="{ background: TYPE_COLORS[i % TYPE_COLORS.length] }" />{{ r.name }}</span>
                            <i class="bar"><i :style="{ width: `${typeW[i] ?? 0}%`, background: TYPE_COLORS[i % TYPE_COLORS.length] }" /></i>
                            <b><AnimatedNumber :value="r.count" /></b>
                        </li>
                    </ul>
                </section>
            </div>
        </div>

        <p class="mt-4 text-xs text-muted">ข้อมูลจากระบบลงเวลา LibWork · นับตามปีงบประมาณ (ต.ค.–ก.ย.) · ยอดรวมเท่านั้น · ข้อมูล ณ {{ asOf }} น.<template v-if="s.stale"> (ตอนนี้ติดต่อระบบไม่ได้ แสดงข้อมูลล่าสุดที่มี)</template></p>
    </Modal>
</template>

<style scoped>
.box { min-width: 0; padding: 16px; border: 1px solid var(--u-line); border-radius: 14px; background: var(--u-box); }
.box h3 { font-size: 16px; font-weight: 700; }
.sub { margin: 2px 0 10px; font-size: 13px; color: var(--color-muted); }
.eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--u-eyebrow); }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.pick { display: grid; gap: 4px; font-size: 12px; color: var(--color-muted); }
.sel { position: relative; display: block; }
.sel select { min-width: 200px; min-height: 42px; padding: 0 40px 0 14px; border: 1px solid var(--u-line); border-radius: 12px; background: var(--color-soft); color: var(--color-ink); font-weight: 700; appearance: none; cursor: pointer; }
.sel select:focus-visible { outline: 2px solid var(--u-on); outline-offset: 1px; }
.sel :deep(svg) { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--color-muted); }
.now { font-size: 15px; color: var(--color-muted); }
.now b { font-size: 34px; color: var(--color-ink); font-variant-numeric: tabular-nums; }
.seg { display: flex; height: 16px; overflow: hidden; border-radius: 99px; background: var(--u-track); }
.seg i { display: block; height: 100%; }
.seg i + i { box-shadow: inset 2px 0 0 var(--u-gap); }
.leg { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 14px; color: var(--color-muted); }
.leg li, .leg2 span { display: flex; align-items: center; gap: 6px; }
.leg li i, .leg2 i { width: 10px; height: 10px; border-radius: 50%; }
.leg li i.none { background: var(--u-track); }
.leg b { color: var(--color-ink); font-variant-numeric: tabular-nums; }
.leg2 { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-bottom: 8px; font-size: 12px; color: var(--color-muted); }
.sum { padding: 12px 10px; border-radius: 14px; border-top: 4px solid var(--c); background: var(--color-soft); text-align: center; }
.sum span { display: block; font-size: 13px; color: var(--color-muted); }
.sum b { display: block; font-size: 28px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.sum small { font-size: 12px; color: var(--color-muted); }
.grp { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 12px; background: var(--color-soft); }
.grp button { min-height: 36px; padding: 0 14px; border-radius: 9px; font-size: 14px; transition: background 0.15s; }
.grp button:hover:not([aria-pressed='true']) { background: var(--u-on-hover); }
.grp button[aria-pressed='true'] { background: var(--u-on); color: var(--u-on-text); box-shadow: var(--u-glow); font-weight: 700; }
.grp button:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 1px; }
.donut { position: relative; width: 190px; margin: 0 auto; padding-top: 6px; }
.donut > div { position: absolute; inset: 6px 0 0; display: grid; place-content: center; text-align: center; }
.donut b { font-size: 24px; line-height: 1.1; }
.donut small { font-size: 12px; color: var(--color-muted); }
.lines { display: grid; gap: 7px; margin-top: 12px; font-size: 14px; }
.lines li { display: flex; align-items: center; gap: 8px; font-variant-numeric: tabular-nums; }
.lines li > span:nth-child(2) { flex: 1; min-width: 0; }
.lines i { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.pc { min-width: 64px; text-align: right; }
.bars { display: grid; gap: 12px; margin-top: 10px; font-size: 13px; }
.bars li { display: grid; grid-template-columns: minmax(0, 14em) minmax(0, 1fr) 50px; align-items: center; gap: 12px; }
.bars li > span { display: flex; align-items: center; gap: 8px; font-weight: 700; }
.bars li > span small { font-weight: 400; color: var(--color-muted); }
.bars li > b { text-align: right; font-variant-numeric: tabular-nums; }
.bars .dot { flex: none; width: 9px; height: 9px; border-radius: 50%; }
.bar { display: block; height: 10px; border-radius: 99px; background: var(--u-track); overflow: hidden; }
.bar > i { display: block; height: 100%; min-width: 4px; border-radius: inherit; background: var(--u-dept); }
@media (max-width: 640px) {
    .sum b { font-size: 24px; }
    .bars li { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 8px; }
    .bars li > .bar { grid-column: 1 / -1; grid-row: 2; }
}
</style>

<!-- สีเฉพาะหน้าต่างนี้ (เพิ่มจากตัวแปร .usage-modal ใน UsageModal.vue) -->
<style>
.pers-modal {
    --u-eyebrow: #9a7400;
    --u-track: rgba(22, 21, 15, 0.08);
    --u-gap: #fff;
    --u-dept: linear-gradient(90deg, #ffc40c, #e8ab00);
}
.pers-modal.holo {
    --u-eyebrow: #ff9a6b;
    --u-track: rgba(110, 180, 255, 0.16);
    --u-gap: rgba(4, 16, 44, 0.9);
    --u-dept: linear-gradient(90deg, #ff9a6b, #ffd34d);
}
.usage-modal.holo.pers-modal .sum {
    border: 1px solid rgba(110, 180, 255, 0.22);
    border-top: 3px solid var(--c);
    background: linear-gradient(160deg, rgba(150, 210, 255, 0.14), rgba(150, 210, 255, 0) 42%), rgba(9, 30, 74, 0.34);
    box-shadow: 0 0 22px rgba(56, 170, 255, 0.12);
}
</style>

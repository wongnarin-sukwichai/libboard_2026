<script setup>
import { computed, ref } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';
import GroupedBars from '@/dashboard/GroupedBars.vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { fmt } from '@/dashboard/hotspots';

// หน้าต่าง "สถิติ E-TRAINING" (ปุ่มท้ายแผง 4D · ผู้ใช้ส่งภาพต้นแบบ 2026-12-25 "เอาเฉพาะข้อมูลที่ API ให้")
// การ์ด 4 ใบ → หมวดหมู่ (กดกางดูหลักสูตร) + หลักสูตรยอดนิยม | สัดส่วนคณะ → ลงทะเบียนรายเดือน → พอดแคสต์ | MSU Library Talk
// ไม่มีในหน้านี้เพราะ API ไม่ส่ง: คลังเนื้อหา, สถานะผู้เรียนรายคน, หลักสูตร/การลงทะเบียนล่าสุด · เป็นยอดสะสม เลือกเดือนไม่ได้
// สีตามโหมด: ตัวแปรจาก .usage-modal (UsageModal.vue) + .comp-modal (ComputerModal.vue)
const props = defineProps({ current: { type: Object, required: true }, holo: { type: Boolean, default: false } });
const emit = defineEmits(['close']);
const c = computed(() => props.current);

const rateW = useTweenedList(() => [c.value.enrollments.rate, c.value.quiz.rate], 1000);

// หมวดหมู่: หมวดแรกกางไว้ก่อน
const openCats = ref(new Set([props.current.categories[0]?.name]));
function toggle(name) {
    const s = new Set(openCats.value);
    if (!s.delete(name)) s.add(name);
    openCats.value = s;
}
const pctOfMax = (rows) => rows.map((r) => (r.count / Math.max(1, ...rows.map((x) => x.count))) * 100);
const catEl = ref(null);
const catW = useTweenedList(() => pctOfMax(c.value.categories), 1000, useInView(catEl, 0.15));

// โดนัทคณะ: 7 อันดับแรกมีสีของตัวเอง ที่เหลือรวมเป็นชิ้นเทา "อื่น ๆ" (รายชื่อครบทุกคณะอยู่ด้านล่าง)
const TOP = 7;
const COLORS = { light: ['#3f6fb5', '#e8ab00', '#b4502a', '#1f8f7a', '#8a5cc2', '#d0568f', '#6d8f2e', '#a39d8f'], holo: ['#38d6ff', '#ffd34d', '#ff9a6b', '#4dff9a', '#b79bff', '#ff6bc1', '#c6f06b', '#7f97bd'] };
const colors = computed(() => COLORS[props.holo ? 'holo' : 'light']);
const facTotal = computed(() => c.value.faculties.reduce((a, f) => a + f.count, 0));
const share = (n) => (facTotal.value ? (n / facTotal.value) * 100 : 0);
const slices = computed(() => {
    const rest = c.value.faculties.slice(TOP);
    const rows = c.value.faculties.slice(0, TOP);
    if (rest.length) rows.push({ name: `อื่น ๆ (${rest.length} หน่วยงาน)`, count: rest.reduce((a, f) => a + f.count, 0) });
    return rows;
});
const RAD = 100 / (2 * Math.PI);
const donutEl = ref(null);
const shownPct = useTweenedList(() => slices.value.map((s) => share(s.count)), 1100, useInView(donutEl, 0.5));
const arcs = computed(() => {
    let at = 0;
    return slices.value.map((s, i) => {
        const p = shownPct.value[i] ?? 0, len = Math.max(p - 0.6, p ? 0.4 : 0);
        const a = { ...s, color: colors.value[i === TOP ? TOP : i], dash: `${len} ${100 - len}`, off: 25 - at };
        at += p;
        return a;
    });
});

const monthText = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
const months = computed(() => c.value.monthly.map((m) => monthText(m.month)));
const monthSeries = computed(() => [{ label: 'ลงทะเบียน (ครั้ง)', color: props.holo ? '#ffd34d' : '#e8ab00', data: c.value.monthly.map((m) => m.count) }]);

const allCourses = ref(false);
const courses = computed(() => (allCourses.value ? c.value.popular : c.value.popular.slice(0, 5)));
const topEl = ref(null);
const topW = useTweenedList(() => pctOfMax(c.value.popular), 1000, useInView(topEl, 0.15));

const media = computed(() => [
    { key: 'podcasts', eyebrow: 'Podcast views', title: 'อันดับยอดรับชมพอดแคสต์', ...c.value.podcasts },
    { key: 'talks', eyebrow: 'Library talk views', title: 'อันดับยอดรับชม MSU Library Talk', ...c.value.talks },
]);
const asOf = computed(() => new Date(c.value.fetchedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }));
</script>

<template>
    <Modal exportable title="สถิติ E-TRAINING" :width="`max-w-6xl usage-modal comp-modal train-modal${holo ? ' holo' : ''}`" @close="emit('close')">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div class="card4" style="--c: #38d6ff">
                <i class="ic"><Icon name="users" /></i>
                <div><span>ผู้เข้าอบรมทั้งหมด</span><b><AnimatedNumber :value="c.learners" /></b><small>คน · จาก {{ c.faculties.length }} คณะและหน่วยงาน</small></div>
            </div>
            <div class="card4" style="--c: #ffb547">
                <i class="ic"><Icon name="course" /></i>
                <div><span>การลงทะเบียนเรียน</span><b><AnimatedNumber :value="c.enrollments.total" /></b>
                    <i class="meter" style="--u-meter: var(--u-zone-bar)"><i :style="{ width: `${rateW[0]}%` }" /></i>
                    <small>เรียนจบ <AnimatedNumber :value="c.enrollments.completed" /> ({{ fmt(c.enrollments.rate, 1) }}%) · กำลังเรียน <AnimatedNumber :value="c.enrollments.inProgress" /></small></div>
            </div>
            <div class="card4" style="--c: #4dff9a">
                <i class="ic"><Icon name="chart" /></i>
                <div><span>อัตราผ่านแบบทดสอบ</span><b><AnimatedNumber :value="c.quiz.rate" :decimals="1" />%</b>
                    <i class="meter"><i :style="{ width: `${rateW[1]}%` }" /></i>
                    <small>ผ่าน <AnimatedNumber :value="c.quiz.passed" /> / <AnimatedNumber :value="c.quiz.total" /> ครั้ง</small></div>
            </div>
            <div class="card4" style="--c: #ff9a6b">
                <i class="ic"><Icon name="podcast" /></i>
                <div><span>หลักสูตร</span><b><AnimatedNumber :value="c.courses" /></b><small>พอดแคสต์ {{ c.podcasts.published }} ตอน · Library Talk {{ c.talks.published }} ตอน</small></div>
            </div>
        </div>

        <div class="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <div class="grid min-w-0 gap-4">
                <section class="box">
                    <p class="eyebrow">Category analytics</p>
                    <h3>จำนวนการลงทะเบียนแยกตามหมวดหมู่</h3>
                    <p class="sub">กดที่หมวดหมู่เพื่อดูหลักสูตรในหมวด</p>
                    <div ref="catEl" class="cats">
                        <div v-for="(k, i) in c.categories" :key="k.name" class="cat">
                            <button type="button" :aria-expanded="openCats.has(k.name)" @click="toggle(k.name)">
                                <span class="row"><Icon name="chevron" class="chev" :class="{ on: openCats.has(k.name) }" /><b>{{ k.name }}</b><small>({{ k.courses.length }} หลักสูตร)</small><b class="n"><AnimatedNumber :value="k.count" /> ครั้ง</b></span>
                                <i class="bar"><i :style="{ width: `${catW[i] ?? 0}%` }" /></i>
                            </button>
                            <div class="fold" :class="{ on: openCats.has(k.name) }" :inert="!openCats.has(k.name)">
                                <ul><li v-for="x in k.courses" :key="x.title"><span>{{ x.title }}</span><b>{{ fmt(x.count) }}</b></li></ul>
                            </div>
                        </div>
                    </div>
                </section>
                <section class="box">
                    <div class="flex items-start justify-between gap-2">
                        <div><p class="eyebrow">Top courses</p><h3>อันดับหลักสูตรยอดนิยม</h3><p class="sub">เรียงตามจำนวนการลงทะเบียนสะสม</p></div>
                        <button v-if="c.popular.length > 5" type="button" class="more" :aria-expanded="allCourses" @click="allCourses = !allCourses">{{ allCourses ? 'ย่อเหลือ 5 อันดับ' : `ดูทั้งหมด (${c.popular.length})` }}</button>
                    </div>
                    <ol ref="topEl" class="top">
                        <li v-for="(x, i) in courses" :key="x.title">
                            <span class="rk" :class="{ first: i === 0 }">{{ i + 1 }}</span>
                            <div><span>{{ x.title }}</span><i class="bar"><i :style="{ width: `${topW[i] ?? 0}%` }" /></i></div>
                            <b class="n"><AnimatedNumber :value="x.count" /></b>
                        </li>
                    </ol>
                </section>
            </div>

            <section class="box">
                <p class="eyebrow">Faculty &amp; unit share</p>
                <h3>สัดส่วนผู้เรียนตามคณะและหน่วยงาน</h3>
                <p class="sub">{{ c.faculties.length }} คณะและหน่วยงาน · เรียงมากไปน้อย</p>
                <div ref="donutEl" class="donut">
                    <svg viewBox="0 0 42 42" role="img" :aria-label="`สัดส่วนผู้เรียน: ${slices.map((s) => `${s.name} ${fmt(share(s.count), 1)}%`).join(', ')}`">
                        <circle cx="21" cy="21" :r="RAD" fill="none" :style="{ stroke: 'var(--color-soft)' }" stroke-width="6" />
                        <circle v-for="a in arcs" :key="a.name" cx="21" cy="21" :r="RAD" fill="none" :stroke="a.color" stroke-width="6" :stroke-dasharray="a.dash" :stroke-dashoffset="a.off"><title>{{ a.name }}: {{ fmt(a.count) }} คน ({{ fmt(share(a.count), 1) }}%)</title></circle>
                    </svg>
                    <div><small>ผู้เรียนรวม</small><b><AnimatedNumber :value="facTotal" /></b><small>คน</small></div>
                </div>
                <ul class="facs">
                    <li v-for="(f, i) in c.faculties" :key="f.name" :title="`${f.name}: ${fmt(f.count)} คน`"><i :style="{ background: colors[Math.min(i, TOP)] }" /><span>{{ f.name }}</span><b>{{ share(f.count) < 0.1 ? '<0.1' : fmt(share(f.count), 1) }}%</b></li>
                </ul>
            </section>
        </div>

        <section class="box mt-4">
            <p class="eyebrow">Monthly enrollments</p>
            <h3>การลงทะเบียนเรียนรายเดือน</h3>
            <p class="sub">หน่วยครั้ง · เดือนล่าสุดยังไม่จบเดือน</p>
            <GroupedBars v-if="months.length" :labels="months" :series="monthSeries" unit="ครั้ง" name="การลงทะเบียนเรียนรายเดือน" />
            <p v-else class="text-sm text-muted">ยังไม่มีการลงทะเบียน</p>
        </section>

        <div class="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <section v-for="m in media" :key="m.key" class="box">
                <p class="eyebrow">{{ m.eyebrow }}</p>
                <h3>{{ m.title }}</h3>
                <p class="sub">เผยแพร่แล้ว {{ m.published }} ตอน · ยอดชมรวม <b><AnimatedNumber :value="m.views" /></b> ครั้ง</p>
                <ol class="vids">
                    <li v-for="(v, i) in m.items" :key="v.title"><small>#{{ i + 1 }}</small><span>{{ v.title }}</span><b><AnimatedNumber :value="v.count" /></b></li>
                    <li v-if="!m.items.length" class="text-muted">ยังไม่มีรายการ</li>
                </ol>
            </section>
        </div>

        <p class="mt-4 text-xs text-muted">ยอดสะสมทั้งหมดจากระบบ E-TRAINING · ไม่มีข้อมูลรายบุคคล · ข้อมูล ณ {{ asOf }} น.<template v-if="c.stale"> (ตอนนี้ติดต่อระบบไม่ได้ แสดงข้อมูลล่าสุดที่มี)</template></p>
    </Modal>
</template>

<style scoped>
.box { min-width: 0; padding: 16px; border: 1px solid var(--u-line); border-radius: 14px; background: var(--u-box); }
.box h3 { font-size: 16px; font-weight: 700; }
.sub { margin: 2px 0 10px; font-size: 13px; color: var(--color-muted); }
.eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--u-eyebrow); }
.card4 { --c: #38d6ff; display: flex; gap: 12px; align-items: flex-start; padding: 16px; border: 1px solid var(--u-line); border-radius: 14px; background: var(--color-soft); }
.card4 .ic { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--u-ic, var(--color-ink)); }
.card4 > div { flex: 1; min-width: 0; }
.card4 span { display: block; font-size: 13px; color: var(--color-muted); }
.card4 b { display: block; font-size: 32px; line-height: 1.15; font-variant-numeric: tabular-nums; }
.card4 small { display: block; font-size: 12px; color: var(--color-muted); }
.meter { display: block; height: 6px; margin: 6px 0; border-radius: 99px; background: var(--u-track); overflow: hidden; }
.meter > i { display: block; height: 100%; border-radius: inherit; background: var(--u-meter); }
.bar { display: block; height: 8px; border-radius: 99px; background: var(--u-track); overflow: hidden; }
.bar > i { display: block; height: 100%; min-width: 4px; border-radius: inherit; background: var(--u-zone-bar); }
.cats { display: grid; gap: 10px; }
.cat { border: 1px solid var(--u-line); border-radius: 12px; overflow: hidden; }
.cat button { display: block; width: 100%; padding: 12px 14px; text-align: left; }
.cat button:hover { background: var(--u-hover); }
.cat button:focus-visible, .more:focus-visible { outline: 2px solid var(--u-on); outline-offset: -2px; }
.row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 14px; }
.row small { color: var(--color-muted); }
.row .n { margin-left: auto; white-space: nowrap; font-variant-numeric: tabular-nums; }
.chev { font-size: 11px; transition: transform 0.25s ease; }
.chev.on { transform: rotate(90deg); }
.fold { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 0.3s ease, opacity 0.3s ease; }
.fold.on { grid-template-rows: 1fr; opacity: 1; }
.fold ul { min-height: 0; overflow: hidden; background: var(--color-soft); }
.fold li { display: flex; justify-content: space-between; gap: 12px; padding: 5px 14px; font-size: 13px; }
.fold li:first-child { padding-top: 10px; }
.fold li:last-child { padding-bottom: 10px; }
.fold li b { font-variant-numeric: tabular-nums; }
.donut { position: relative; width: 190px; margin: 0 auto 14px; }
.donut > div { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; }
.donut b { font-size: 26px; line-height: 1.1; }
.donut small { font-size: 12px; color: var(--color-muted); }
.facs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 10px; font-size: 13px; }
.facs li { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 5px 10px; border-radius: 8px; background: var(--color-soft); }
.facs i { flex: none; width: 9px; height: 9px; border-radius: 50%; }
.facs span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.facs b { font-variant-numeric: tabular-nums; }
.more { flex: none; min-height: 36px; padding: 0 12px; border-radius: 9px; background: var(--color-soft); font-size: 13px; font-weight: 700; }
.more:hover { background: var(--u-on-hover); }
.top { display: grid; gap: 12px; font-size: 13px; }
.top li { display: grid; grid-template-columns: 28px minmax(0, 1fr) 44px; align-items: center; gap: 10px; }
.top .rk { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--color-soft); font-weight: 700; }
.top .rk.first { background: #ffc40c; color: #111; }
.top .bar { height: 6px; margin-top: 4px; }
.top .bar > i { background: var(--u-top-bar); }
.top .n { text-align: right; font-size: 14px; font-variant-numeric: tabular-nums; }
.vids { font-size: 14px; }
.vids li { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--u-line); }
.vids small { color: var(--color-muted); }
.vids span { flex: 1; min-width: 0; }
.vids b { font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: reduce) { .fold, .chev { transition: none; } }
@media (max-width: 640px) {
    .card4 { padding: 12px 10px; }
    .card4 .ic { display: none; }
    .card4 b { font-size: 26px; }
    .facs { grid-template-columns: minmax(0, 1fr); }
}
</style>

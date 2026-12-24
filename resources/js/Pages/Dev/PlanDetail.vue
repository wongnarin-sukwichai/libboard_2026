<script setup>
// [DEV ONLY] รายละเอียดรายการ ใช้ทั้งแบบกางในตารางและแบบ modal (ผู้ใช้ขอให้ลองสลับ 2026-12-24) — ลบพร้อม PlanOverview.vue
import GroupedBars from '@/dashboard/GroupedBars.vue';
import { MONTHS, STEPS, LADDER, dateText, procNote, pct, ladder, money, p1 } from './planMock.js';

defineProps({
    item: { type: Object, required: true },
    today: { type: Object, required: true },
    isLate: { type: Function, required: true },
    gap: { type: Function, required: true },
    wide: { type: Boolean, default: true }, // ในตารางกว้าง = 2 คอลัมน์ที่จอ xl · ใน modal = ตั้งแต่ lg
});

const k = (v) => Math.round(v / 100) / 10; // พันบาท
const detailSeries = (it) => [
    { label: 'แผน', color: '#cfc8b8', data: it.plan.map(k) },
    { label: 'เบิกจริง', color: '#1f9d63', data: it.paidM.map(k) },
];
// แถบขั้นตอนใต้กราฟ: ช่องละเดือน ตรงกับแท่งกราฟ (ช่อง "ก่อน" = ขั้นที่เกิดก่อน ต.ค.)
const stepStrip = (it) => [-1, ...MONTHS.keys()].map((m) => it.proc.dates.map((d, i) => ({ n: i + 1, d })).filter((s) => s.d && s.d[0] === m)
    .map((s) => ({ ...s, cls: s.n === 8 ? 'paid' : s.n === it.proc.step ? 'cur' : '' })));
</script>

<template>
        <div class="plan-detail space-y-4">
        <div class="note-box" :class="{ empty: !item.note }">
            <h3 class="h3">หมายเหตุ / สาเหตุ</h3>
            <template v-if="item.note"><p>{{ item.note.text }}</p><small>{{ item.note.by }} · {{ item.note.at }}</small></template>
            <p v-else class="text-sm text-muted">ยังไม่มีหมายเหตุ <span class="text-xs">(ระบบจริง: งานแผน/พัสดุบันทึกในหลังบ้าน)</span></p>
        </div>
        <div class="grid gap-4" :class="wide ? `xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]` : `lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]`">
            <div class="space-y-3">
                <div class="grid grid-cols-3 gap-2 md:grid-cols-6">
                    <div v-for="t in [['งบประมาณ', item.budget], ['ผูกพัน', item.bound], ['เงินยืม', item.loan], ['เบิกจ่าย', item.paid], ['คงเหลือ', item.left]]" :key="t[0]" class="sum mini">
                        <span>{{ t[0] }}</span><b>{{ money(t[1]) }}</b>
                    </div>
                    <div class="sum mini" :class="isLate(item) ? 'bad' : 'ok'">
                        <span>{{ isLate(item) ? 'ล่าช้ากว่าแผน' : 'เทียบแผน' }}</span><b>{{ isLate(item) ? money(gap(item)) : 'ตามแผน' }}</b>
                    </div>
                </div>
                <div class="box">
                    <h3 class="h3">แผนเทียบเบิกจริง รายเดือน (พันบาท)</h3>
                    <div class="mb-2 flex gap-4 text-xs text-muted"><span><i class="lg" style="background: #cfc8b8" /> แผน</span><span><i class="lg" style="background: #1f9d63" /> เบิกจริง</span></div>
                    <GroupedBars :labels="MONTHS" :series="detailSeries(item)" unit="พันบาท" :name="`แผนเทียบเบิกจริง ${item.name}`" />
                    <template v-if="item.proc">
                        <div class="strip" aria-label="ขั้นตอนจัดซื้อตามเดือน">
                            <span v-for="(cell, ci) in stepStrip(item)" :key="ci" :class="{ pre: ci === 0 }">
                                <i v-for="st in cell" :key="st.n" :class="st.cls" :title="`ขั้น ${st.n} ${STEPS[st.n - 1]} · ${dateText(st.d)}`">{{ st.n }}</i>
                                <small v-if="ci === 0">ก่อน</small>
                            </span>
                        </div>
                        <p class="mt-1 text-xs text-muted">ตัวเลขใต้กราฟ = ขั้นตอนจัดซื้อที่ทำในเดือนนั้น · เงินออกได้เมื่อถึงขั้น 8 (สีเขียว) · สีทอง = ขั้นปัจจุบัน</p>
                        <p v-for="nt in [procNote(item, today)]" :key="nt?.text" class="pnote" :class="nt?.tone">{{ nt?.text }}</p>
                    </template>
                </div>
            </div>
            <div class="box">
                <template v-if="item.proc">
                    <h3 class="h3">ขั้นตอนจัดซื้อจัดจ้าง</h3>
                    <ol class="steps">
                        <li v-for="(s, i) in STEPS" :key="s" :class="{ done: i < item.proc.step, cur: i === item.proc.step - 1 && item.proc.step < 8 }">
                            <i>{{ i + 1 }}</i><span>{{ s }}</span><small>{{ item.proc.dates[i] ? dateText(item.proc.dates[i]) : i < item.proc.step ? '—' : 'ยังไม่ถึง' }}</small>
                        </li>
                    </ol>
                    <p v-if="item.proc.step < 8" class="mt-3 text-sm">อยู่ที่ขั้น <b>{{ STEPS[item.proc.step - 1] }}</b> ตั้งแต่ {{ dateText(item.proc.dates[item.proc.step - 1]) }} <span class="text-muted">(ระบบจริงจะนับว่าค้างมากี่วัน)</span></p>
                </template>
                <template v-else-if="item.children && item.group">
                    <h3 class="h3">รายการในกลุ่มนี้</h3>
                    <ul class="divide-y divide-line text-sm">
                        <li v-for="c in item.children" :key="c.code" class="flex justify-between gap-3 py-1.5">
                            <span><small class="code">{{ c.code }}</small>{{ c.name }}<b v-if="isLate(c)" class="late-tag">ล่าช้า</b></span>
                            <span class="text-right"><b>{{ p1(pct(c.paid, c.budget)) }}</b><small class="qtxt">{{ money(c.paid) }} / {{ money(c.budget) }}</small></span>
                        </li>
                    </ul>
                </template>
                <template v-else>
                    <h3 class="h3">สถานะ (จากไฟล์การเงิน)</h3>
                    <ol class="steps">
                        <li v-for="(s, i) in LADDER.slice(1)" :key="s" :class="{ done: i < ladder(item), cur: i === ladder(item) - 1 && ladder(item) < 4 }">
                            <i>{{ i + 1 }}</i><span>{{ s }}</span><small>{{ i < ladder(item) ? '✓' : '' }}</small>
                        </li>
                    </ol>
                    <p class="mt-3 text-xs text-muted">ไม่มีข้อมูลขั้นตอนจัดซื้อ — ถ้าผู้รับผิดชอบโครงการมีไฟล์ติดตามขั้นตอน จะแสดงตรงนี้แทน</p>
                </template>
            </div>
        </div>
    </div>
</template>

<style>
/* ไม่ scoped เพราะใช้ทั้งในตารางและใน modal (Teleport) · ทุกกฎอยู่ใต้ .plan-detail */
.plan-detail .sum { padding: 12px 14px; border-radius: 14px; background: #fff; box-shadow: 0 1px 0 var(--color-line), 0 0 0 1px var(--color-line); }
.plan-detail .sum span { display: block; font-size: 13px; color: var(--color-muted); }
.plan-detail .sum b { display: block; font-size: 28px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.plan-detail .sum small { font-size: 12px; color: var(--color-muted); }
.plan-detail .sum.ok { box-shadow: inset 0 3px 0 #1f9d63, 0 0 0 1px var(--color-line); }
.plan-detail .sum.bad { box-shadow: inset 0 3px 0 #d9534f, 0 0 0 1px var(--color-line); }
.plan-detail .sum.bad b { color: #b42318; }
.plan-detail .sum.mini { padding: 8px 10px; background: var(--color-soft); box-shadow: none; }
.plan-detail .sum.mini b { font-size: 16px; }
.plan-detail .sum.mini.ok b { color: #1f9d63; }
.plan-detail .h3 { margin-bottom: 6px; font-size: 14px; font-weight: 700; }
.plan-detail .h3 small { font-weight: 400; color: var(--color-muted); }
.plan-detail .code { display: block; font-size: 11px; color: var(--color-muted); font-variant-numeric: tabular-nums; }
.plan-detail .late-tag { margin-left: 6px; padding: 0 6px; border-radius: 99px; background: #fde8e6; color: #b42318; font-size: 11px; white-space: nowrap; }
.plan-detail .qtxt { display: block; margin-top: 2px; font-size: 11px; color: var(--color-muted); font-variant-numeric: tabular-nums; }
.plan-detail .lg { display: inline-block; width: 10px; height: 10px; margin-right: 4px; border-radius: 3px; vertical-align: -1px; }
.plan-detail .lg.ok { background: #1f9d63; }
.plan-detail .lg.warn { background: #e8a200; }
.plan-detail .lg.bad { background: #d9534f; }
.plan-detail .lg.future { border: 1px dashed #8a8476; }
.plan-detail .box { padding: 14px; border: 1px solid var(--color-line); border-radius: 14px; background: #fff; }
.plan-detail .steps { display: grid; gap: 6px; font-size: 13px; }
.plan-detail .steps li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 8px; color: var(--color-muted); }
.plan-detail .steps li i { display: grid; width: 24px; height: 24px; place-items: center; border-radius: 50%; background: #ece8dd; font-style: normal; font-size: 12px; }
.plan-detail .steps li.done { color: var(--color-ink); }
.plan-detail .steps li.done i { background: #1f9d63; color: #fff; }
.plan-detail .steps li.cur i { background: #ffc40c; color: #111; box-shadow: 0 0 0 3px rgba(255, 196, 12, 0.35); }
.plan-detail .steps li.cur span { font-weight: 700; }
.plan-detail .chips, .plan-detail .strip > span { display: flex; flex-wrap: wrap; gap: 2px; }
.plan-detail .chips i, .plan-detail .strip i { display: grid; width: 16px; height: 16px; place-items: center; border-radius: 50%; background: #ece8dd; color: #5d5852; font-size: 10px; font-style: normal; font-weight: 700; }
.plan-detail .chips i.cur, .plan-detail .strip i.cur { background: #ffc40c; color: #111; }
.plan-detail .chips i.paid, .plan-detail .strip i.paid { background: #1f9d63; color: #fff; }
.plan-detail .strip { display: grid; grid-template-columns: 44px repeat(12, minmax(0, 1fr)); margin-right: 4px; padding-top: 6px; border-top: 1px dashed var(--color-line); }
.plan-detail .strip > span { justify-content: center; align-content: flex-start; min-height: 20px; }
.plan-detail .strip > span.pre { justify-content: flex-start; border-right: 1px dashed var(--color-line); }
.plan-detail .strip small { width: 100%; font-size: 10px; color: var(--color-muted); }
.plan-detail .pnote { margin-top: 6px; padding: 6px 10px; border-radius: 8px; font-size: 13px; font-weight: 700; background: var(--color-soft); }
.plan-detail .pnote.bad { background: #fde8e6; color: #b42318; }
.plan-detail .pnote.warn { background: #fff3c9; color: #7a5a00; }
.plan-detail .pnote.ok { background: #e3f5ec; color: #146c43; }
.plan-detail .note-box { padding: 12px 14px; border-left: 4px solid #ffc40c; border-radius: 10px; background: #fff8dc; }
.plan-detail .note-box.empty { border-left-color: #ddd8cc; background: var(--color-soft); }
.plan-detail .note-box p { font-size: 15px; }
.plan-detail .note-box small { color: var(--color-muted); font-size: 12px; }
</style>

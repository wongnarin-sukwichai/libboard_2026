<script setup>
// [DEV ONLY] ตัวอย่างหน้า "ติดตามการเบิกจ่าย" แบบหน้าแยก (ผู้ใช้สั่ง 2026-12-24: ไม่ทำเป็น modal เพราะข้อมูลละเอียด) — ลบพร้อม PlanPreview.vue + planMock.js เมื่อทำระบบจริง
// ระบบจริง: หน้านี้ต้องอยู่หลัง PIN เลขานุการ (คุกกี้ libboard_sec) ข้อมูลส่งจาก server เท่านั้น
import { computed, nextTick, onMounted, ref } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import PublicLayout from '@/Layouts/PublicLayout.vue';
import GroupedBars from '@/dashboard/GroupedBars.vue';
import Modal from '@/Components/Modal.vue';
import PlanDetail from './PlanDetail.vue';
import {
    MONTHS, QUARTERS, STEPS, KINDS, FUNDS, LADDER, FYS,
    dataset, dateText, dueUntil, procNote, sum, upto, pct, ladder, money, short, p1, merge, lateRule,
} from './planMock.js';

defineOptions({ layout: PublicLayout });

const params = new URLSearchParams(window.location.search);

/* ---------- ปีงบ (ค่าเริ่มต้น = ปีล่าสุดที่มีข้อมูล) ---------- */
const fy = ref(FYS.includes(+params.get('fy')) ? +params.get('fy') : FYS[0]);
const D = computed(() => dataset(fy.value));
const T = computed(() => D.value.today);

/* ---------- ตัวกรอง ---------- */
const q = ref('');
const fund = ref('all');
const kind = ref('all');
const lateOnly = ref(false);
const sort = ref('kind');
// ผู้ใช้ตกลง 2026-12-24: แสดงทุกรายการ (ไม่รวมรายการประจำ) · ล่าช้า = เบิกน้อยกว่าแผนสะสมของรายการเอง ถึงสิ้นเดือนที่แล้ว
const { gap, isLate } = lateRule(() => 'plan', () => T.value);

const inFund = computed(() => D.value.items.filter((x) => fund.value === 'all' || x.fund === fund.value));
const total = computed(() => merge(inFund.value));
const lateList = computed(() => inFund.value.filter(isLate));
const byFund = computed(() => FUNDS.map((f) => merge(D.value.items.filter((x) => x.fund === f), { name: f })).filter((f) => f.budget));
const byKind = computed(() => Object.entries(KINDS).map(([k, name]) => merge(inFund.value.filter((x) => x.kind === k), { k, name })).filter((g) => g.children.length));
const markM = computed(() => (T.value.closed ? 11 : T.value.m)); // ขีด "แผนถึงวันนี้"

const rows = computed(() => {
    let list = inFund.value.filter((x) => kind.value === 'all' || x.kind === kind.value);
    const s = q.value.trim().toLowerCase();
    if (s) list = list.filter((x) => `${x.code} ${x.name}`.toLowerCase().includes(s) || x.children?.some((c) => `${c.code} ${c.name}`.toLowerCase().includes(s)));
    if (lateOnly.value) list = list.filter(isLate);
    const by = {
        kind: () => 0,
        late: (a, b) => gap(b) - gap(a),
        low: (a, b) => pct(a.paid, a.budget) - pct(b.paid, b.budget),
        budget: (a, b) => b.budget - a.budget,
    }[sort.value];
    return [...list].sort(by);
});
const keyOf = (it) => it.code || it.name;

// ช่องไตรมาส: กรอบ = แผนไตรมาส, แถบ = เบิกจริง · สีเทียบแผนที่ถึงกำหนดแล้ว
const NOWQ = computed(() => (T.value.closed ? -1 : Math.floor(T.value.m / 3)));
const nowX = computed(() => `${(((T.value.m % 3) + T.value.frac) / 3) * 100}%`);
function quarter(it, qi) {
    const ms = [qi * 3, qi * 3 + 1, qi * 3 + 2];
    const plan = sum(ms.map((m) => it.plan[m])), paid = sum(ms.map((m) => it.paidM[m]));
    const future = ms[0] > T.value.m;
    const dueQ = sum(ms.filter((m) => m <= dueUntil(T.value)).map((m) => it.plan[m]));
    let tone = 'none';
    if (!future && (plan || paid)) tone = paid >= dueQ ? 'ok' : paid >= dueQ * 0.5 ? 'warn' : 'bad';
    if (future && plan) tone = 'future';
    return { plan, paid, w: plan ? Math.min(100, pct(paid, plan)) : paid ? 100 : 0, off: !plan && paid > 0, tone, now: qi === NOWQ.value };
}

/* ---------- กราฟรวมทั้งปี (สะสม) ---------- */
const k = (v) => Math.round(v / 100) / 10; // แสดงกราฟเป็นพันบาท ไม่ให้ตัวเลขแกนยาวจนถูกตัด
const cum = (a) => a.map((_, i) => upto(a, i));
const yearSeries = computed(() => [
    { label: 'แผนสะสม', color: '#cfc8b8', data: cum(total.value.plan).map(k) },
    { label: 'เบิกจริงสะสม', color: '#1f9d63', data: cum(total.value.paidM).map((v, i) => (i <= T.value.m ? k(v) : 0)) },
]);

/* ---------- รายละเอียดรายการ (ขยายในตาราง) ---------- */
const open = ref(null);
const toggle = (it) => (open.value = open.value === keyOf(it) ? null : keyOf(it));
// รายละเอียดเปิดเป็น modal (ผู้ใช้เลือก 2026-12-24 หลังลองเทียบกับแบบกางในตาราง)
const openItem = computed(() => rows.value.find((x) => keyOf(x) === open.value) ?? null);

// มาจากแผง 2C (?code=) → เปิดรายการนั้นแล้วเลื่อนไปหา
onMounted(async () => {
    const code = params.get('code');
    const it = code && D.value.items.find((x) => x.code === code);
    if (!it) return;
    open.value = code;
    await nextTick();
    document.getElementById(`row-${code}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
</script>

<template>
    <Head title="ติดตามการเบิกจ่าย ปีงบประมาณ 2570" />
    <div class="plan-vars mx-auto max-w-[1600px] space-y-5 px-4 py-6">
        <div class="rounded-xl border border-dashed border-amber-500 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            <b>หน้าตัวอย่าง (DEV ONLY)</b> · ข้อมูลสมมุติ ไม่ใช่ตัวเลขจริง · วันนี้สมมุติ = 24 ธ.ค. 2569 · ปีงบ 2569 = ตัวอย่างปีที่จบแล้ว
        </div>

        <!-- หัวหน้า -->
        <header class="flex flex-wrap items-end justify-between gap-3">
            <div>
                <Link :href="`/dev/preview/plan?fy=${fy}`" class="text-sm text-muted hover:text-ink">← กลับแดชบอร์ด</Link>
                <h1 class="flex flex-wrap items-center gap-2 text-2xl font-bold">ติดตามการเบิกจ่าย ปีงบประมาณ <select v-model="fy" class="fysel" aria-label="ปีงบประมาณ"><option v-for="y in FYS" :key="y" :value="y">{{ y }}</option></select><span v-if="T.closed" class="closed">ปิดปีแล้ว</span></h1>
                <p class="text-sm text-muted">สำนักวิทยบริการ · ต.ค. {{ fy - 1 }} – ก.ย. {{ fy }} · {{ T.closed ? `ผลปิดปี (ความล่าช้าคิด ณ สิ้นปีงบ)` : `ตอนนี้อยู่ไตรมาส ${NOWQ + 1}` }}</p>
            </div>
            <div class="flex flex-wrap gap-2 text-xs">
                <span v-for="s in D.sources" :key="s[0]" class="src"><b>{{ s[0] }}</b> ณ {{ s[1] }} · {{ s[2] }}</span>
            </div>
        </header>

        <!-- สรุปบนสุด -->
        <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <div class="sum"><span>งบประมาณ</span><b>{{ short(total.budget) }}</b><small>บาท · {{ inFund.length }} รายการ</small></div>
            <div class="sum"><span>{{ T.closed ? `แผนทั้งปี` : `แผนถึงสิ้นเดือนนี้` }}</span><b>{{ p1(pct(upto(total.plan, markM), total.budget)) }}</b><small>{{ short(upto(total.plan, markM)) }} บาท</small></div>
            <div class="sum ok"><span>เบิกจ่ายแล้ว</span><b>{{ p1(pct(total.paid, total.budget)) }}</b><small>{{ short(total.paid) }} บาท</small></div>
            <div class="sum"><span>ผูกพัน + เงินยืม</span><b>{{ short(total.bound + total.loan) }}</b><small>บาท · รอเบิก</small></div>
            <div class="sum"><span>คงเหลือ</span><b>{{ short(total.left) }}</b><small>บาท</small></div>
            <div class="sum bad"><span>ล่าช้ากว่าแผน</span><b>{{ lateList.length }}</b><small>รายการ</small></div>
        </div>

        <!-- ภาพรวมทั้งปี -->
        <div class="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <section class="card p-4">
                <h3 class="h3">แผนเทียบเบิกจริง สะสมรายเดือน (พันบาท)</h3>
                <div class="mb-2 flex gap-4 text-xs text-muted"><span><i class="lg" style="background: #cfc8b8" /> แผนสะสม</span><span><i class="lg" style="background: #1f9d63" /> เบิกจริงสะสม{{ T.closed ? `` : ` (ถึงเดือนนี้)` }}</span></div>
                <GroupedBars :labels="MONTHS" :series="yearSeries" unit="พันบาท" name="แผนเทียบเบิกจริงสะสมรายเดือน" />
            </section>
            <section class="card space-y-5 p-4">
                <div>
                    <h3 class="h3">แยกตามแหล่งเงิน <small>(ขีดดำ = {{ T.closed ? `แผนทั้งปี` : `แผนถึงวันนี้` }})</small></h3>
                    <button v-for="f in byFund" :key="f.name" type="button" class="fund" :class="{ sel: fund === f.name }" @click="fund = fund === f.name ? 'all' : f.name">
                        <span>{{ f.name }}</span>
                        <i><i :style="{ width: `${pct(f.paid, f.budget)}%` }" /><u :style="{ left: `${pct(upto(f.plan, markM), f.budget)}%` }" /></i>
                        <b>{{ p1(pct(f.paid, f.budget)) }}</b>
                        <small>{{ short(f.paid) }} / {{ short(f.budget) }}</small>
                    </button>
                </div>
                <div>
                    <h3 class="h3">แยกตามประเภท</h3>
                    <button v-for="g in byKind" :key="g.k" type="button" class="fund" :class="{ sel: kind === g.k }" @click="kind = kind === g.k ? 'all' : g.k">
                        <span>{{ g.name }} <em>{{ g.children.length }}</em></span>
                        <i><i :style="{ width: `${pct(g.paid, g.budget)}%` }" /><u :style="{ left: `${pct(upto(g.plan, markM), g.budget)}%` }" /></i>
                        <b>{{ p1(pct(g.paid, g.budget)) }}</b>
                        <small>{{ short(g.paid) }} / {{ short(g.budget) }}</small>
                    </button>
                </div>
                <p class="text-xs text-muted">กดแถบเพื่อกรองตารางด้านล่าง</p>
            </section>
        </div>

        <!-- ตาราง -->
        <section class="card space-y-3 p-4">
            <div class="flex flex-wrap items-center gap-2 text-sm">
                <input v-model="q" type="search" class="input !w-56 !py-1.5" placeholder="ค้นหารหัส / ชื่อรายการ">
                <select v-model="fund" class="input !w-auto !py-1.5"><option value="all">ทุกแหล่งเงิน</option><option v-for="f in FUNDS" :key="f">{{ f }}</option></select>
                <select v-model="kind" class="input !w-auto !py-1.5"><option value="all">ทุกประเภท</option><option v-for="(n, k) in KINDS" :key="k" :value="k">{{ n }}</option></select>
                <select v-model="sort" class="input !w-auto !py-1.5" aria-label="เรียงตาม">
                    <option value="kind">เรียงตามประเภท</option><option value="late">ล่าช้ามากสุดก่อน</option><option value="low">เบิกน้อยสุดก่อน</option><option value="budget">งบมากสุดก่อน</option>
                </select>
                <label class="opt"><input v-model="lateOnly" type="checkbox"> เฉพาะที่ล่าช้า</label>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full min-w-[1150px] text-sm">
                    <thead>
                        <tr>
                            <th class="text-left">รหัส · รายการ</th>
                            <th class="w-[8%] text-right">งบประมาณ<small>บาท</small></th>
                            <th v-for="(qq, i) in QUARTERS" :key="i" class="w-[11%]" :class="{ nowq: i === NOWQ }">{{ qq[0] }}<small>{{ qq[1] }}<template v-if="i === NOWQ"> · <span class="today">│ วันนี้</span></template></small></th>
                            <th class="w-[8%]">เบิกแล้ว</th>
                            <th class="w-[176px] text-left">ขั้นตอน</th>
                            <th class="w-8" />
                        </tr>
                    </thead>
                    <tbody>
                        <template v-for="it in rows" :key="keyOf(it)">
                            <tr :id="`row-${keyOf(it)}`" class="row" :class="{ grp: it.group, opened: open === keyOf(it) }" @click="toggle(it)">
                                <td>
                                    <div class="flex items-start gap-2">
                                        <span class="kind" :class="it.kind">{{ KINDS[it.kind] }}</span>
                                        <span class="min-w-0"><small class="code">{{ it.code || it.fund }}</small>{{ it.name }}<b v-if="isLate(it)" class="late-tag">ล่าช้า −{{ short(gap(it)) }}</b><small v-if="it.note" class="note" :title="it.note.text">หมายเหตุ: {{ it.note.text }}</small></span>
                                    </div>
                                </td>
                                <td class="text-right tabular-nums">{{ money(it.budget) }}</td>
                                <td v-for="qi in [0, 1, 2, 3]" :key="qi" class="qc">
                                    <template v-for="c in [quarter(it, qi)]" :key="qi">
                                        <template v-if="c.plan || c.paid">
                                            <div class="qbar" :class="[c.tone, { off: c.off }]" :title="`แผน ${money(c.plan)} · เบิก ${money(c.paid)} บาท`">
                                                <i :style="{ width: `${c.w}%` }" />
                                                <u v-if="c.now" :style="{ left: nowX }" />
                                            </div>
                                            <small class="qtxt">{{ c.off ? 'นอกแผน ' : '' }}เบิก {{ money(c.paid) }} / {{ money(c.plan) }}</small>
                                        </template>
                                        <span v-else class="text-muted">–</span>
                                    </template>
                                </td>
                                <td class="text-center"><b>{{ p1(pct(it.paid, it.budget)) }}</b><small class="qtxt">{{ money(it.paid) }}</small></td>
                                <td>
                                    <template v-if="it.proc">
                                        <span class="lad steps8"><i v-for="s in 8" :key="s" :class="{ on: s < it.proc.step || it.proc.step === 8, cur: s === it.proc.step && s < 8 }" :title="`ขั้น ${s} ${STEPS[s - 1]} · ${it.proc.dates[s - 1] ? dateText(it.proc.dates[s - 1]) : s <= it.proc.step ? `—` : `ยังไม่ถึง`}`" /></span>
                                        <small class="block">ขั้น {{ it.proc.step }}/8 {{ STEPS[it.proc.step - 1] }}</small>
                                    </template>
                                    <template v-else-if="!it.group">
                                        <span class="lad"><i v-for="s in 4" :key="s" :class="{ on: s <= ladder(it) }" :title="LADDER[s]" /></span>
                                        <small class="block">{{ LADDER[ladder(it)] }}</small>
                                    </template>
                                    <small v-else class="text-muted">{{ it.children.length }} รายการ</small>
                                </td>
                                <td class="text-center text-muted"><span class="chev">›</span></td>
                            </tr>
                        </template>
                        <tr v-if="!rows.length"><td colspan="9" class="py-8 text-center text-muted">ไม่มีรายการตามเงื่อนไข</td></tr>
                    </tbody>
                    <tfoot>
                        <tr>
                            <td><b>รวม{{ fund === 'all' ? 'ทุกแหล่งเงิน' : fund }}</b></td>
                            <td class="text-right tabular-nums"><b>{{ money(total.budget) }}</b></td>
                            <td v-for="qi in [0, 1, 2, 3]" :key="qi" class="qc">
                                <template v-for="c in [quarter(total, qi)]" :key="qi">
                                    <div class="qbar" :class="c.tone"><i :style="{ width: `${c.w}%` }" /><u v-if="c.now" :style="{ left: nowX }" /></div>
                                    <small class="qtxt">เบิก {{ money(c.paid) }} / {{ money(c.plan) }}</small>
                                </template>
                            </td>
                            <td class="text-center"><b>{{ p1(pct(total.paid, total.budget)) }}</b></td>
                            <td colspan="2" />
                        </tr>
                    </tfoot>
                </table>
            </div>
            <div class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                <span><i class="lg ok" /> ตามแผน</span><span><i class="lg warn" /> ต่ำกว่าแผน</span><span><i class="lg bad" /> ต่ำกว่าแผนมาก (&lt; 50%)</span><span><i class="lg future" /> ยังไม่ถึง (กรอบประ = แผน)</span>
                <span v-if="!T.closed"><i class="lg todayl" /> วันนี้</span>
                <span><span class="lad steps8 inline-flex align-middle"><i class="on" /><i class="on" /><i class="cur" /><i /></span> ขั้นตอนจัดซื้อ 8 ขั้น (จากไฟล์พัสดุ): เขียว = ผ่านแล้ว · ทอง = ขั้นปัจจุบัน</span>
                <span><span class="lad inline-flex align-middle"><i class="on" /><i class="on" /><i /></span> รายการอื่น 4 ช่อง = สถานะคำนวณจากไฟล์การเงิน (ผูกพัน → ยืม → เบิกบางส่วน → เบิกครบ)</span>
                <span>ตัวเลขใต้แถบ = เบิก / แผน ของไตรมาสนั้น (บาท) · กดแถวเพื่อดูรายละเอียด</span>
            </div>
        </section>
    </div>
    <!-- รายละเอียดรายการ (modal) -->
    <Modal v-if="openItem" :title="openItem.code ? `${openItem.code} · ${openItem.name}` : openItem.name" width="max-w-6xl plan-vars" @close="open = null">
        <p class="mb-2 text-sm text-muted">{{ openItem.fund }} · {{ KINDS[openItem.kind] }} · ปีงบ {{ fy }}</p>
        <PlanDetail :item="openItem" :today="T" :is-late="isLate" :gap="gap" :wide="false" />
    </Modal>
</template>

<style scoped>
.src { padding: 4px 10px; border-radius: 99px; background: var(--color-soft); color: var(--color-muted); }
.src b { color: var(--color-ink); }
.sum { padding: 12px 14px; border-radius: 14px; background: #fff; box-shadow: 0 1px 0 var(--color-line), 0 0 0 1px var(--color-line); }
.sum span { display: block; font-size: 13px; color: var(--color-muted); }
.sum b { display: block; font-size: 28px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.sum small { font-size: 12px; color: var(--color-muted); }
.sum.ok { box-shadow: inset 0 3px 0 #1f9d63, 0 0 0 1px var(--color-line); }
.sum.bad { box-shadow: inset 0 3px 0 #d9534f, 0 0 0 1px var(--color-line); }
.sum.bad b { color: #b42318; }
.sum.mini { padding: 8px 10px; background: var(--color-soft); box-shadow: none; }
.sum.mini b { font-size: 16px; }
.sum.mini.ok b { color: #1f9d63; }
.h3 { margin-bottom: 6px; font-size: 14px; font-weight: 700; }
.h3 small { font-weight: 400; color: var(--color-muted); }
.fund { display: grid; width: 100%; grid-template-columns: 7.5em minmax(0, 1fr) 3.5em 10.5em; align-items: center; gap: 8px; margin-top: 4px; padding: 4px 6px; border-radius: 8px; font-size: 13px; text-align: left; }
.fund:hover { background: rgba(255, 196, 12, 0.1); }
.fund.sel { background: rgba(255, 196, 12, 0.22); }
.fund em { font-style: normal; font-size: 11px; color: var(--color-muted); }
.fund > i { position: relative; height: 12px; border-radius: 6px; background: rgba(0, 0, 0, 0.07); }
.fund > i > i { display: block; height: 100%; border-radius: 6px; background: #1f9d63; }
.fund > i > u { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #16150f; }
.fund b { text-align: right; font-variant-numeric: tabular-nums; }
.fund small { text-align: right; font-size: 11px; color: var(--color-muted); font-variant-numeric: tabular-nums; }
.code { display: block; font-size: 11px; color: var(--color-muted); font-variant-numeric: tabular-nums; }
table th { padding: 8px; background: #111110; color: #fff; font-weight: 700; text-align: center; }
table th small { display: block; font-size: 11px; font-weight: 400; color: #c9c3b6; }
table th.nowq { background: #2d2a22; box-shadow: inset 0 -3px 0 #ffc40c; }
table td { padding: 8px; border-bottom: 1px solid var(--color-line); vertical-align: middle; }
tr.row { cursor: pointer; }
tr.row:hover { background: rgba(255, 196, 12, 0.1); }
tr.grp { background: var(--color-soft); }
tr.opened { background: rgba(255, 196, 12, 0.16); }
tfoot td { border-top: 2px solid #111110; background: var(--color-soft); }
.chev { display: inline-block; font-size: 18px; transition: transform 0.2s; }
.kind { flex: none; margin-top: 2px; padding: 1px 7px; border-radius: 99px; font-size: 11px; background: #eee; }
.kind.project { background: #e3efff; color: #1d4f91; }
.kind.equip { background: #fff3c9; color: #7a5a00; }
.kind.renov { background: #fde7dc; color: #8a3a14; }
.kind.routine { background: #ecebe6; color: #5d5852; }
.late-tag { margin-left: 6px; padding: 0 6px; border-radius: 99px; background: #fde8e6; color: #b42318; font-size: 11px; white-space: nowrap; }
.qbar { position: relative; height: 14px; border: 1px solid #bdb6a6; border-radius: 4px; background: #fff; }
.qbar > i { display: block; height: 100%; border-radius: 3px 0 0 3px; }
.qbar.ok > i { background: #1f9d63; }
.qbar.warn > i { background: #e8a200; }
.qbar.bad { border-color: #d9534f; }
.qbar.bad > i { background: #d9534f; }
.qbar.future { border-style: dashed; background: transparent; }
.qbar.off > i { background: repeating-linear-gradient(45deg, #1f9d63 0 4px, #5fc195 4px 8px); }
.qbar > u { position: absolute; top: -4px; bottom: -4px; width: 2px; background: #16150f; } /* วันนี้ (ผู้ใช้เลือกสีดำ 2026-12-24) */
th .today { color: #ffc40c; font-weight: 700; }
.lg.todayl { width: 2px; height: 12px; border-radius: 0; background: #16150f; }
.note { display: block; width: 0; min-width: 100%; /* ไม่ดันคอลัมน์ให้กว้าง */ overflow: hidden; margin-top: 2px; color: #7a5a00; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.lad { display: flex; gap: 3px; }
.lad i { width: 18px; height: 6px; border-radius: 3px; background: #ddd8cc; }
.lad i.on { background: #1f9d63; }
.lad i.cur { background: #ffc40c; }
.lad.steps8 i { width: 9px; } /* 8 ขั้นยาวเท่าแถบ 4 ช่อง · รูปร่างต่างกันโดยตั้งใจ: จัดซื้อ = ขั้นตอนจริง, 4 ช่อง = สถานะคำนวณ */
.chips i.done { background: #1f9d63; color: #fff; }
.qtxt { display: block; margin-top: 2px; font-size: 11px; color: var(--color-muted); font-variant-numeric: tabular-nums; }
.opt { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 99px; background: var(--color-soft); cursor: pointer; }
.lg { display: inline-block; width: 10px; height: 10px; margin-right: 4px; border-radius: 3px; vertical-align: -1px; }
.lg.ok { background: #1f9d63; }
.lg.warn { background: #e8a200; }
.lg.bad { background: #d9534f; }
.lg.future { border: 1px dashed #8a8476; }
.box { padding: 14px; border: 1px solid var(--color-line); border-radius: 14px; background: #fff; }
.steps { display: grid; gap: 6px; font-size: 13px; }
.steps li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 8px; color: var(--color-muted); }
.steps li i { display: grid; width: 24px; height: 24px; place-items: center; border-radius: 50%; background: #ece8dd; font-style: normal; font-size: 12px; }
.steps li.done { color: var(--color-ink); }
.steps li.done i { background: #1f9d63; color: #fff; }
.steps li.cur i { background: #ffc40c; color: #111; box-shadow: 0 0 0 3px rgba(255, 196, 12, 0.35); }
.steps li.cur span { font-weight: 700; }
.chips, .strip > span { display: flex; flex-wrap: wrap; gap: 2px; }
.chips i, .strip i { display: grid; width: 16px; height: 16px; place-items: center; border-radius: 50%; background: #ece8dd; color: #5d5852; font-size: 10px; font-style: normal; font-weight: 700; }
.chips i.cur, .strip i.cur { background: #ffc40c; color: #111; }
.chips i.paid, .strip i.paid { background: #1f9d63; color: #fff; }
.strip { display: grid; grid-template-columns: 44px repeat(12, minmax(0, 1fr)); margin-right: 4px; padding-top: 6px; border-top: 1px dashed var(--color-line); }
.strip > span { justify-content: center; align-content: flex-start; min-height: 20px; }
.strip > span.pre { justify-content: flex-start; border-right: 1px dashed var(--color-line); }
.strip small { width: 100%; font-size: 10px; color: var(--color-muted); }
.pnote { margin-top: 6px; padding: 6px 10px; border-radius: 8px; font-size: 13px; font-weight: 700; background: var(--color-soft); }
.pnote.bad { background: #fde8e6; color: #b42318; }
.pnote.warn { background: #fff3c9; color: #7a5a00; }
.pnote.ok { background: #e3f5ec; color: #146c43; }
.fysel { padding: 0 6px; border: 2px solid #ffc40c; border-radius: 8px; background: #fff; font: inherit; }
.closed { padding: 2px 10px; border-radius: 99px; background: #ecebe6; font-size: 13px; font-weight: 400; color: #5d5852; }
th small { display: block; }
@media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
</style>

<!-- ตัวแปรสีที่ GroupedBars ใช้ (ปกติมาจาก .usage-modal) -->
<style>
.plan-vars {
    --u-grid: rgba(22, 21, 15, 0.09);
    --u-hover: rgba(22, 21, 15, 0.045);
    --u-tip: #111110;
    --u-tip-line: transparent;
}
</style>

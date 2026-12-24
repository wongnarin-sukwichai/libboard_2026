<script setup>
// [DEV ONLY] ตัวอย่างแท็บ "นโยบายและแผน" ในแผง 2C ด้วยข้อมูลสมมุติ (ผู้ใช้รับหน้าตาแล้ว 2026-12-24) — ลบไฟล์นี้ + planMock.js + PlanOverview.vue + route /dev/preview/plan* เมื่อทำระบบจริง
import { computed, ref } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import PublicLayout from '@/Layouts/PublicLayout.vue';
import { FUNDS, FYS, dataset, merge, pct, upto, short, p1, lateRule } from './planMock.js';

defineOptions({ layout: PublicLayout });

// ปีงบ: ค่าเริ่มต้น = ปีล่าสุดที่มีข้อมูล (ผู้ใช้ตกลง 2026-12-24)
const q0 = +new URLSearchParams(window.location.search).get('fy');
const fy = ref(FYS.includes(q0) ? q0 : FYS[0]);
const D = computed(() => dataset(fy.value));
const T = computed(() => D.value.today);
const markM = computed(() => (T.value.closed ? 11 : T.value.m));
const { gap, isLate } = lateRule(() => 'plan', () => T.value);
const total = computed(() => merge(D.value.items));
const lateList = computed(() => D.value.items.filter(isLate).sort((a, b) => gap(b) - gap(a)));
const byFund = computed(() => FUNDS.map((f) => merge(D.value.items.filter((x) => x.fund === f), { name: f })).filter((f) => f.budget));
const OVERVIEW = computed(() => `/dev/preview/plan/overview?fy=${fy.value}`);
</script>

<template>
    <Head title="ตัวอย่าง: นโยบายและแผน (แผง 2C)" />
    <div class="mx-auto max-w-[1400px] space-y-5 px-4 py-6">
        <div class="rounded-xl border border-dashed border-amber-500 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            <b>หน้าตัวอย่าง (DEV ONLY)</b> · ข้อมูลสมมุติ ไม่ใช่ตัวเลขจริง · วันนี้สมมุติ = 24 ธ.ค. 2569 · ปีงบ 2569 = ตัวอย่างปีที่จบแล้ว ·
            หน้าแรกจะแสดงแค่แผงนี้ กด "ดูภาพรวมทั้งหมด" ไปอีกหน้า
        </div>

        <section class="max-w-[390px]">
            <p class="mb-2 text-sm font-bold text-muted">แท็บ "นโยบายและแผน" ในแผง 2C (หลังใส่ PIN)</p>
            <div class="card space-y-4 p-4">
                <div class="flex items-center justify-between gap-2 text-sm">
                    <span class="font-bold">ปีงบประมาณ <select v-model="fy" class="fysel" aria-label="ปีงบประมาณ"><option v-for="y in FYS" :key="y" :value="y">{{ y }}</option></select></span>
                    <span class="text-xs text-muted">{{ T.closed ? `ปิดปีแล้ว` : `ข้อมูลถึง ${T.text}` }}</span>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <div class="tile"><span>เบิกจ่ายแล้ว</span><b>{{ p1(pct(total.paid, total.budget)) }}</b><em>{{ short(total.paid) }} / {{ short(total.budget) }} บาท</em></div>
                    <div class="tile"><span>ล่าช้ากว่าแผน</span><b class="text-red-700">{{ lateList.length }}</b><em>รายการ</em></div>
                </div>
                <div>
                    <h3 class="h3">แยกตามแหล่งเงิน <small>(ขีดดำ = {{ T.closed ? `แผนทั้งปี` : `แผนถึงวันนี้` }})</small></h3>
                    <div v-for="f in byFund" :key="f.name" class="fund">
                        <span>{{ f.name }}</span>
                        <i><i :style="{ width: `${pct(f.paid, f.budget)}%` }" /><u :style="{ left: `${pct(upto(f.plan, markM), f.budget)}%` }" /></i>
                        <b>{{ p1(pct(f.paid, f.budget)) }}</b>
                    </div>
                </div>
                <div>
                    <h3 class="h3">{{ T.closed ? `เบิกไม่ถึงแผนมากที่สุด 5 อันดับ` : `ล่าช้ามากที่สุด 5 อันดับ` }} <small>(ห่างจากแผน)</small></h3>
                    <Link v-for="it in lateList.slice(0, 5)" :key="it.code" :href="`${OVERVIEW}&code=${it.code}`" class="late">
                        <span><small>{{ it.code }}</small>{{ it.name }}</span><b>−{{ short(gap(it)) }}</b>
                    </Link>
                </div>
                <Link :href="OVERVIEW" class="btn-primary w-full justify-center">ดูภาพรวมทั้งหมด</Link>
                <p class="text-xs text-muted">ข้อมูล: <template v-for="(s, i) in D.sources" :key="i">{{ i ? ' · ' : '' }}{{ s[0] }} ณ {{ s[1].replace(' 2569', '') }}</template></p>
            </div>
        </section>
    </div>
</template>

<style scoped>
.tile { padding: 10px 12px; border-radius: 12px; background: var(--color-soft); }
.tile span { display: block; font-size: 13px; color: var(--color-muted); }
.tile b { display: block; font-size: 26px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.tile em { font-size: 12px; font-style: normal; color: var(--color-muted); }
.h3 { margin-bottom: 6px; font-size: 14px; font-weight: 700; }
.h3 small { font-weight: 400; color: var(--color-muted); }
.fund { display: grid; grid-template-columns: 6.5em minmax(0, 1fr) 3.5em; align-items: center; gap: 8px; margin-top: 6px; font-size: 13px; }
.fund > i { position: relative; height: 12px; border-radius: 6px; background: rgba(0, 0, 0, 0.07); }
.fund > i > i { display: block; height: 100%; border-radius: 6px; background: #1f9d63; }
.fund > i > u { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #16150f; }
.fund b { text-align: right; font-variant-numeric: tabular-nums; }
.fysel { padding: 0 4px; border: 2px solid #ffc40c; border-radius: 6px; background: #fff; font: inherit; }
.late { display: flex; width: 100%; justify-content: space-between; gap: 8px; padding: 6px 2px; border-bottom: 1px solid var(--color-line); text-align: left; font-size: 13px; }
.late:hover { background: rgba(255, 196, 12, 0.12); }
.late small { display: block; font-size: 11px; color: var(--color-muted); }
.late b { flex: none; color: #b42318; font-variant-numeric: tabular-nums; }
</style>

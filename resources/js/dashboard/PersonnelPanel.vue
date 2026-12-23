<script setup>
import { computed } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import FadeSwap from '@/Components/FadeSwap.vue';
import Icon from '@/Components/Icon.vue';
import HBars from '@/dashboard/HBars.vue';
import { useTweenedList } from '@/composables/useTween';
import { TODAY_PARTS } from '@/dashboard/usePersonnel';

// แท็บ "บุคคล" ในแผง 2C (หลังใส่ PIN เลขานุการ · ผู้ใช้ตกลง 2026-12-23): ข้อมูลจากระบบลงเวลา LibWork ยอดรวมเท่านั้น
// วันนี้ มาแล้ว X / Y คน + แถบสัดส่วน → ลา / สาย / OT ทั้งปีงบ → บุคลากรแยกตามประเภท → ปุ่มเปิดหน้าต่างสถิติงานบุคคล
const props = defineProps({ state: { type: Object, required: true } });
const emit = defineEmits(['open']);

const s = computed(() => props.state.stats);
const parts = computed(() => {
    const t = s.value?.today;
    if (!t) return [];
    const v = { ontime: Math.max(0, t.present - t.late), late: t.late, leave: t.leave, duty: t.duty };
    return TODAY_PARTS.map(([k, label, color]) => ({ k, label, color, v: v[k], pct: t.total ? (v[k] / t.total) * 100 : 0 }));
});
const widths = useTweenedList(() => parts.value.map((p) => p.pct), 900);
const dateText = computed(() => (s.value?.today.date ? new Date(`${s.value.today.date}T00:00:00`).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short' }) : ''));
const asOf = computed(() => (s.value?.fetched_at ? new Date(s.value.fetched_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : ''));
</script>

<template>
    <FadeSwap>
        <div v-if="!state.loaded" key="load" class="nodata"><Icon name="refresh" :size="24" class="animate-spin" /><b>กำลังโหลดข้อมูล…</b><span>จากระบบลงเวลา LibWork</span></div>
        <div v-else-if="!s" key="none" class="nodata"><Icon name="chart" :size="26" /><b>ยังไม่มีข้อมูลจากระบบลงเวลา LibWork</b><span>{{ state.error || 'จะแสดงเมื่อเชื่อมต่อได้' }}</span></div>
        <div v-else key="data" class="pers">
            <h3>วันนี้ · {{ dateText }}</h3>
            <template v-if="s.today.workday">
                <p class="now">มาแล้ว <b><AnimatedNumber :value="s.today.present" /></b> / <AnimatedNumber :value="s.today.total" /> คน</p>
                <div class="seg" role="img" :aria-label="parts.map((p) => `${p.label} ${p.v} คน`).join(', ') + ` · ยังไม่ลงเวลา ${s.today.not_checked_in} คน`">
                    <i v-for="(p, i) in parts" :key="p.k" :style="{ width: `${widths[i] ?? 0}%`, background: p.color }" />
                </div>
                <ul class="leg">
                    <li v-for="p in parts" :key="p.k"><i :style="{ background: p.color }" />{{ p.label }} <b><AnimatedNumber :value="p.v" /></b></li>
                    <li><i class="none" />ยังไม่ลงเวลา <b><AnimatedNumber :value="s.today.not_checked_in" /></b></li>
                </ul>
            </template>
            <p v-else class="holiday">วันนี้เป็นวันหยุด · ลง OT <AnimatedNumber :value="s.today.ot" /> คน</p>

            <h3>ปีงบประมาณ {{ s.fiscal_year }} ถึงวันนี้</h3>
            <div v-if="s.totals" class="tiles">
                <div class="tile"><span>ลา</span><b><AnimatedNumber :value="s.totals.leave_total" :decimals="s.totals.leave_total % 1 ? 1 : 0" /><small>วัน</small></b></div>
                <div class="tile"><span>สาย</span><b><AnimatedNumber :value="s.totals.late_count" /><small>ครั้ง</small></b></div>
                <div class="tile"><span>OT</span><b><AnimatedNumber :value="s.totals.ot_hours" :decimals="s.totals.ot_hours % 1 ? 1 : 0" /><small>ชม.</small></b></div>
            </div>

            <h3>บุคลากรแยกตามประเภท</h3>
            <HBars :rows="s.headcount.by_type.map((r) => [r.name, r.count])" unit="คน" />

            <div class="acts"><button type="button" @click="emit('open')"><Icon name="chart" /> ดูสถิติงานบุคคล</button></div>
            <p class="src">ระบบลงเวลา LibWork · ยอดรวมเท่านั้น · ข้อมูล ณ {{ asOf }} น.<template v-if="s.stale"> (ติดต่อระบบไม่ได้ แสดงข้อมูลล่าสุด)</template></p>
        </div>
    </FadeSwap>
</template>

<style scoped>
.now { margin: 2px 0 8px; font-size: 15px; color: var(--mute); }
.now b { font-size: 30px; color: var(--ink, inherit); font-variant-numeric: tabular-nums; }
.seg { display: flex; height: 14px; overflow: hidden; border-radius: 99px; background: rgba(140, 150, 170, 0.25); }
.seg i { display: block; height: 100%; }
.seg i + i { box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.85); }
.leg { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 8px 0 14px; font-size: 13px; color: var(--mute); }
.leg li { display: flex; align-items: center; gap: 6px; }
.leg li i { width: 10px; height: 10px; border-radius: 50%; }
.leg li i.none { background: rgba(140, 150, 170, 0.35); }
.leg b { color: var(--ink, inherit); font-variant-numeric: tabular-nums; }
.holiday { margin: 2px 0 14px; color: var(--mute); }
</style>

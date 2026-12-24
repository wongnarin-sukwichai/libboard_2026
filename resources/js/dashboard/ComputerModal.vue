<script setup>
import { computed, ref } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';
import { useInView } from '@/composables/useInView';
import { useTweenedList } from '@/composables/useTween';
import { changeText, fmt } from '@/dashboard/hotspots';
import { useHistory } from '@/dashboard/useHistory';

// หน้าต่าง "สถิติคอมพิวเตอร์" (ปุ่มท้ายแผง 3C · ผู้ใช้ส่งภาพต้นแบบ 2026-12-23): Monthly snapshot + เลือกเดือน (ย้อนหลัง 3 เดือน)
// การ์ด 4 ใบ (เข้าใช้งานทั้งหมด · โซนที่มีการใช้งาน · โซนที่ใช้งานสูงสุด · เครื่องในระบบ) → จำนวนครั้งแยกตามโซน | เครื่องที่ถูกใช้งานสูงสุด
// สีตามโหมด (ผู้ใช้เลือก): ใช้กรอบ/ตัวแปรสีเดียวกับหน้าต่างสถิติ LibRoom (.usage-modal / .usage-modal.holo ใน UsageModal.vue)
// ทุกตัวเลข/แท่งขยับ · เปลี่ยนเดือนแล้วไหลไปค่าใหม่ (ห้ามใส่ :key ตามเดือน)
const props = defineProps({ current: { type: Object, required: true }, holo: { type: Boolean, default: false } });
const emit = defineEmits(['close']);

const { months, month, view, loading, error } = useHistory('comlib', () => props.current, 3);
const c = computed(() => view.value);
const isNow = computed(() => month.value === props.current.month);

const zonesEl = ref(null);
const topEl = ref(null);
const zoneMax = computed(() => Math.max(1, ...c.value.zones.map((z) => z.sessions)));
const topMax = computed(() => Math.max(1, ...c.value.top.map((x) => x.sessions)));
const zoneW = useTweenedList(() => c.value.zones.map((z) => (z.sessions / zoneMax.value) * 100), 1000, useInView(zonesEl, 0.15));
const topW = useTweenedList(() => c.value.top.map((x) => (x.sessions / topMax.value) * 100), 1000, useInView(topEl, 0.15));
const usedPct = computed(() => (c.value.machineCount ? (c.value.activeMachines / c.value.machineCount) * 100 : 0));
const usedW = useTweenedList(() => [usedPct.value], 1000, ref(true));

const change = computed(() => changeText(c.value));
const asOf = computed(() => new Date(c.value.fetchedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }));
</script>

<template>
    <Modal exportable title="สถิติคอมพิวเตอร์" :width="`max-w-6xl usage-modal comp-modal${holo ? ' holo' : ''}`" @close="emit('close')">
        <section class="box head">
            <div class="min-w-0">
                <p class="eyebrow">Monthly snapshot</p>
                <h3 class="text-lg">สถิติประจำเดือน{{ c.monthText }}</h3>
                <p class="sub !mb-0">เลือกเดือนเพื่อดูจำนวนครั้งการเข้าใช้งานคอมพิวเตอร์ทุกโซน</p>
            </div>
            <label class="pick">
                <span>เดือนที่ต้องการดู</span>
                <span class="sel">
                    <select v-model="month" :disabled="loading" aria-label="เดือนที่ต้องการดู">
                        <option v-for="m in months" :key="m.key" :value="m.key">{{ m.label }}</option>
                    </select>
                    <Icon :name="loading ? 'refresh' : 'calendar'" :class="{ 'animate-spin': loading }" />
                </span>
            </label>
        </section>
        <p v-if="error" class="mt-2 text-sm text-[var(--u-down)]">{{ error }}</p>

        <div class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4" :class="{ 'opacity-60': loading }">
            <div class="card4" style="--c: #38d6ff">
                <i class="ic"><Icon name="chart" /></i>
                <div><span>เข้าใช้งานทั้งหมด</span><b><AnimatedNumber :value="c.sessions" /></b><small>ครั้ง{{ isNow ? 'ในเดือนนี้' : `ใน${c.monthText}` }}</small><small v-if="change" class="chg" :class="c.change >= 0 ? 'up' : 'down'">{{ change }}</small></div>
            </div>
            <div class="card4" style="--c: #ffb547">
                <i class="ic">{{ c.activeZones }}</i>
                <div><span>โซนที่มีการใช้งาน</span><b><AnimatedNumber :value="c.activeZones" /></b><small>จาก {{ c.zoneCount }} โซน</small></div>
            </div>
            <div class="card4" style="--c: #4dff9a">
                <i class="ic">{{ (c.leading?.short ?? '–').slice(0, 2).toUpperCase() }}</i>
                <div><span>โซนที่ใช้งานสูงสุด</span><b class="txt">{{ c.leading?.short ?? '–' }}</b><small v-if="c.leading"><AnimatedNumber :value="c.leading.sessions" /> ครั้ง · {{ fmt(c.leading.share, 1) }}%</small></div>
            </div>
            <div class="card4 hi" style="--c: #5ee0c8">
                <div class="w-full"><span>เครื่องในระบบ</span><b><AnimatedNumber :value="c.machineCount" /></b><small>มีการใช้งาน <AnimatedNumber :value="c.activeMachines" /> เครื่อง · ครอบคลุมทุกโซน</small>
                    <i class="meter"><i :style="{ width: `${usedW[0]}%` }" /></i></div>
            </div>
        </div>

        <div class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" :class="{ 'opacity-60': loading }">
            <section class="box">
                <div class="flex items-start justify-between gap-2">
                    <div><p class="eyebrow">Zone activity</p><h3>จำนวนครั้งแยกตามโซน</h3><p class="sub">เปรียบเทียบการเข้าใช้งานของแต่ละพื้นที่ใน{{ isNow ? 'เดือนนี้' : c.monthText }}</p></div>
                    <span class="text-sm text-muted"><AnimatedNumber :value="c.sessions" /> ครั้ง</span>
                </div>
                <ul ref="zonesEl" class="zbars">
                    <li v-for="(z, i) in c.zones" :key="z.code" :title="`${z.label}: ${fmt(z.sessions)} ครั้ง · ${z.machines} เครื่อง`">
                        <span><i />{{ z.label }}</span>
                        <i class="bar"><i :style="{ width: `${zoneW[i] ?? 0}%` }" /></i>
                        <b><AnimatedNumber :value="z.sessions" /></b>
                    </li>
                </ul>
            </section>

            <section class="box">
                <p class="eyebrow">Top machines</p>
                <h3>เครื่องที่ถูกใช้งานสูงสุด</h3>
                <p class="sub">จัดอันดับจากจำนวนครั้งใน{{ isNow ? 'เดือนนี้' : c.monthText }}</p>
                <ol ref="topEl" class="top">
                    <li v-for="(x, i) in c.top" :key="x.id">
                        <span class="rk">{{ String(i + 1).padStart(2, '0') }}</span>
                        <div><b>{{ x.id }}</b><small>{{ x.zone }}</small><i class="bar"><i :style="{ width: `${topW[i] ?? 0}%` }" /></i></div>
                        <b class="n"><AnimatedNumber :value="x.sessions" /></b>
                    </li>
                    <li v-if="!c.top.length" class="text-sm text-muted">ยังไม่มีการใช้งาน</li>
                </ol>
            </section>
        </div>

        <p class="mt-4 text-xs text-muted">นับจำนวนครั้งที่เข้าใช้งานเครื่อง (ระบบคอมพิวเตอร์ ComLib) · ไม่มีข้อมูลรายบุคคล · ข้อมูล ณ {{ asOf }} น.<template v-if="c.stale"> (ตอนนี้ติดต่อระบบไม่ได้ แสดงข้อมูลล่าสุดที่มี)</template></p>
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
.card4 { --c: #38d6ff; display: flex; gap: 12px; align-items: flex-start; padding: 16px; border: 1px solid var(--u-line); border-radius: 14px; background: var(--color-soft); }
.card4 .ic { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--u-ic, var(--color-ink)); font-size: 13px; font-weight: 700; font-style: normal; }
.card4 span { display: block; font-size: 13px; color: var(--color-muted); }
.card4 b { display: block; font-size: 32px; line-height: 1.15; font-variant-numeric: tabular-nums; }
.card4 b.txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.card4 small { display: block; font-size: 12px; color: var(--color-muted); }
.card4 .chg { margin-top: 2px; font-weight: 700; }
.card4.hi { background: color-mix(in srgb, var(--c) 16%, var(--color-soft)); border-color: color-mix(in srgb, var(--c) 45%, transparent); }
.meter { display: block; height: 6px; margin-top: 10px; border-radius: 99px; background: var(--u-track); }
.meter > i { display: block; height: 100%; border-radius: inherit; background: var(--u-meter); }
.up { color: var(--u-up); }
.down { color: var(--u-down); }
.zbars { display: grid; gap: 12px; margin-top: 6px; font-size: 13px; }
.zbars li { display: grid; grid-template-columns: minmax(0, 15em) minmax(0, 1fr) 54px; align-items: center; gap: 12px; }
.zbars li > span { display: flex; align-items: center; gap: 8px; font-weight: 700; }
.zbars li > span i { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--u-zone); box-shadow: 0 0 0 3px color-mix(in srgb, var(--u-zone) 25%, transparent); }
.zbars li > b { text-align: right; font-variant-numeric: tabular-nums; }
.bar { display: block; height: 10px; border-radius: 99px; background: var(--u-track); overflow: hidden; }
.bar > i { display: block; height: 100%; min-width: 4px; border-radius: inherit; background: var(--u-zone-bar); }
.top { display: grid; gap: 10px; margin-top: 4px; }
.top li { display: grid; grid-template-columns: 26px minmax(0, 1fr) 40px; align-items: center; gap: 10px; }
.top .rk { font-size: 11px; color: var(--color-muted); font-variant-numeric: tabular-nums; }
.top li b { font-size: 14px; }
.top li small { display: block; margin-bottom: 4px; font-size: 11px; color: var(--color-muted); }
.top .bar { height: 6px; }
.top .bar > i { background: var(--u-top-bar); }
.top .n { text-align: right; font-variant-numeric: tabular-nums; }
@media (max-width: 640px) {
    .card4 { padding: 12px 10px; }
    .card4 .ic { display: none; }
    .card4 b { font-size: 26px; }
    .zbars li { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 8px; }
    .zbars li > .bar { grid-column: 1 / -1; grid-row: 2; }
}
</style>

<!-- สีเฉพาะหน้าต่างนี้ (เพิ่มจากตัวแปร .usage-modal ใน UsageModal.vue) -->
<style>
.comp-modal {
    --u-eyebrow: #9a7400;
    --u-track: rgba(22, 21, 15, 0.08);
    --u-zone: #e8ab00;
    --u-zone-bar: linear-gradient(90deg, #ffc40c, #e8ab00);
    --u-top-bar: #1f8f7a;
    --u-meter: #1f8f7a;
}
.comp-modal.holo {
    --u-eyebrow: #5ee0c8;
    --u-track: rgba(110, 180, 255, 0.16);
    --u-zone: #ffd34d;
    --u-zone-bar: linear-gradient(90deg, #ffd34d, #ffb000);
    --u-top-bar: #5ee0c8;
    --u-meter: linear-gradient(90deg, #5ee0c8, #4dff9a);
    --u-ic: #e3f2ff;
}
.usage-modal.holo .card4 {
    border: 1px solid rgba(110, 180, 255, 0.22);
    background:
        linear-gradient(90deg, transparent, var(--c), transparent) 50% 0/72% 1px no-repeat,
        radial-gradient(120% 90% at 0% 100%, color-mix(in srgb, var(--c) 17%, transparent), transparent 62%),
        linear-gradient(160deg, rgba(150, 210, 255, 0.16), rgba(150, 210, 255, 0) 42%),
        rgba(9, 30, 74, 0.34);
    box-shadow: 0 0 26px rgba(56, 170, 255, 0.14), inset 0 1px 0 rgba(170, 230, 255, 0.1);
    text-shadow: 0 1px 2px rgba(0, 10, 40, 0.6);
}
.usage-modal.holo .card4.hi { background: linear-gradient(90deg, transparent, var(--c), transparent) 50% 0/72% 1px no-repeat, linear-gradient(160deg, rgba(94, 224, 200, 0.28), rgba(9, 30, 74, 0.5)); }
.usage-modal.holo .comp-modal .box, .usage-modal.holo.comp-modal .box { --c: #5ee0c8; }
</style>

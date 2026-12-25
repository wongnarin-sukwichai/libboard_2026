<script setup>
import { computed } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import FadeSwap from '@/Components/FadeSwap.vue';
import Icon from '@/Components/Icon.vue';
import HBars from '@/dashboard/HBars.vue';
import HourlyChart from '@/dashboard/HourlyChart.vue';
import DailyStack from '@/dashboard/DailyStack.vue';
import PulseLine from '@/dashboard/PulseLine.vue';
import PersonnelPanel from '@/dashboard/PersonnelPanel.vue';
import { fmt, gateSeries, HOURS, HS, monthRange, pulseLanes, pulseNote, pulsePeak, pulseSum } from '@/dashboard/hotspots';
import { url } from '@/utils/url';

// แผงสถิติด้านขวา: ไม่ได้เลือกจุด = ภาพรวมวันนี้ · เลือกจุด = การ์ด กราฟ ส่วนเสริม ปุ่ม ของจุดนั้น
const props = defineProps({
    sel: { type: String, default: null },
    data: { type: Object, required: true },
    theme: { type: String, default: 'light' },
    tab: { type: String, default: null }, // แท็บที่เลือก (เฉพาะจุดที่มี HS.tabs เช่น 2C)
    personnel: { type: Object, default: null }, // แท็บ "บุคคล" ของ 2C: { loaded, stats, error } จาก usePersonnel (หลัง PIN เท่านั้น)
});
const emit = defineEmits(['select', 'tab', 'action', 'usage', 'computers', 'personnel', 'gate', 'training']);

// ระบบประตู (2A + ภาพรวม): กราฟรายวันของเดือนนี้แยกอาคาร · แท่งที่เน้น = วันนี้
const daily = computed(() => (props.data.gate ? gateSeries(props.data.gate, 'daily', props.theme) : []));

const h = computed(() => (props.sel ? HS[props.sel] : null));
// กราฟ 'peak' (3A/3B/4B/3C): บอกช่วงที่คนใช้มากที่สุดใต้กราฟ · หน่วยตาม chart[2] (คน / ครั้ง)
const peak = computed(() => {
    if (h.value?.chart?.[3] !== 'peak' || noData.value) return null;
    const arr = h.value.chart[1](props.data), v = Math.max(...arr), i = arr.indexOf(v);
    return v > 0 ? { v, unit: h.value.chart[2].trim(), range: `${HOURS[i]}:00–${+HOURS[i] + 1}:00 น.` } : { v: 0 };
});
// แสดงข้อความแทนตัวเลข: จุดที่ยังไม่มีระบบเก็บสถิติ (HS.empty) หรือดึงข้อมูลจากระบบต้นทาง (LibRoom / คอมพิวเตอร์) ไม่ได้
const tabNow = computed(() => h.value?.tabs?.find((t) => t.key === props.tab) ?? h.value?.tabs?.[0] ?? null);
const noData = computed(() => {
    if (tabNow.value?.empty) return [`ยังไม่มีข้อมูลงาน${tabNow.value.label}`, 'จะแสดงที่นี่เมื่อเริ่มนำข้อมูลเข้าระบบ'];
    if (h.value?.empty) return ['ยังไม่มีข้อมูลสถิติ', 'จะแสดงที่นี่เมื่อเริ่มเก็บข้อมูลของจุดนี้'];
    if (h.value?.top && !props.data[props.sel]) return [`ยังไม่มีข้อมูลจาก${h.value.source ?? 'ระบบ LibRoom'}`, 'จะแสดงเมื่อเชื่อมต่อได้'];
    return null;
});
const top = computed(() => (!noData.value && h.value?.top?.(props.data)) || null); // ส่วนก่อนกราฟ (แยกตามห้อง ของ 3A/3B/4B)
</script>

<template>
    <!-- ภาพรวม -->
    <div v-if="!h">
        <div class="ph">
            <div>
                <h2>ภาพรวมวันนี้</h2>
                <p>สำนักวิทยบริการ · อัปเดตอัตโนมัติ</p>
            </div>
        </div>
        <img class="photo" :src="url('/img/dashboard/building-front.jpg')" alt="ด้านหน้าอาคารสำนักวิทยบริการ">
        <div class="tiles">
            <div class="tile">
                <span>ผู้เข้าใช้วันนี้</span>
                <b><AnimatedNumber :value="data.gate ? data.gate.in_today : '–'" /><small>คน</small></b>
                <em v-if="data.gate">เมื่อวาน {{ fmt(data.gate.yesterday) }} คน</em>
            </div>
            <div class="tile">
                <span>ผู้เข้าใช้เดือนนี้</span>
                <b><AnimatedNumber :value="data.gate ? data.gate.in_month : '–'" /><small>คน</small></b>
                <em>{{ monthRange() }}</em>
            </div>
        </div>
        <template v-if="data.gate">
            <h3>ผู้เข้าใช้รายวัน (เดือนนี้) · แท่งเส้นประคือวันนี้</h3>
            <div class="dleg"><span v-for="s in daily" :key="s.label"><i :style="{ background: s.color }" />{{ s.short }}</span></div>
            <DailyStack :labels="data.gate.days" :series="daily" :mark="data.gate.days.length - 1" />
        </template>
        <p v-else class="src">ยังไม่มีข้อมูลจากระบบประตู</p>
        <p class="src">หุ่นคนในโมเดลเป็นภาพประกอบ ไม่ได้แสดงจำนวนคนจริง</p>
        <h3>จุดที่ดูสถิติได้</h3>
        <div class="go">
            <button v-for="(s, k) in HS" :key="k" type="button" @click="emit('select', k)">
                <span class="num">{{ s.n }}</span><span>{{ s.title }}</span><span><Icon v-if="s.locked" name="lock" /> ชั้น {{ s.floor }}</span>
            </button>
        </div>
    </div>

    <!-- จุดที่เลือก -->
    <div v-else>
        <div class="ph">
            <span class="num">{{ h.n }}</span>
            <div>
                <h2>{{ h.title }}</h2>
                <p>{{ h.subOf?.(data) ?? h.sub }}</p>
            </div>
            <button type="button" class="x" aria-label="ปิด" @click="emit('select', null)"><Icon name="x" :size="18" /></button>
        </div>
        <img v-if="h.img" class="photo" :class="{ slim: top }" :src="url(h.img)" :alt="h.title">
        <div v-if="h.tabs" class="ptabs" role="group" aria-label="เลือกงาน">
            <button v-for="t in h.tabs" :key="t.key" type="button" :aria-pressed="t.key === tabNow.key" @click="emit('tab', t.key)">{{ t.label }}</button>
        </div>
        <PersonnelPanel v-if="tabNow?.key === 'personnel' && personnel" :state="personnel" @open="emit('personnel')" />
        <FadeSwap v-else-if="noData">
            <div :key="noData[0]" class="nodata"><Icon name="chart" :size="26" /><b>{{ noData[0] }}</b><span>{{ noData[1] }}</span></div>
        </FadeSwap>
        <template v-else>
        <div class="tiles">
            <div v-for="t in h.tiles(data)" :key="t[0]" class="tile">
                <span>{{ t[0] }}</span>
                <b><AnimatedNumber :value="t[1]" /><small v-if="t[2]">{{ t[2] }}</small></b>
                <em v-if="t[3]">{{ t[3] }}</em>
            </div>
        </div>
        <template v-if="top">
            <h3>{{ top.title }}</h3>
            <HBars :rows="top.rows" :unit="top.unit" :two="top.two" />
        </template>
        <template v-if="h.pulse">
            <h3>สแกนเข้าใช้บริการ · 60 นาทีล่าสุด</h3>
            <div class="pulse-box"><PulseLine :points="data.gate.pulse" :lanes="pulseLanes(data.gate, theme)" :window="data.gate.pulse_window" /></div>
            <p class="peak">
                <template v-if="pulseNote(data.gate)">{{ pulseNote(data.gate) }}</template>
                <template v-else>
                    <i class="live-dot" /> <b>Live</b> · 60 นาทีล่าสุดสแกนเข้า <b><AnimatedNumber :value="pulseSum(data.gate)" /></b> คน
                    <template v-if="pulsePeak(data.gate)"> · มากสุด <b>{{ pulsePeak(data.gate).time }} น.</b> ({{ fmt(pulsePeak(data.gate).n) }} คน · เส้นประ)</template>
                </template>
            </p>
        </template>
        <template v-if="h.daily">
            <h3>ผู้เข้าใช้รายวัน (เดือนนี้) · แท่งเส้นประคือวันนี้</h3>
            <div class="dleg"><span v-for="s in daily" :key="s.label"><i :style="{ background: s.color }" />{{ s.short }}</span></div>
            <DailyStack :labels="data.gate.days" :series="daily" :mark="data.gate.days.length - 1" />
        </template>
        <template v-if="h.chart">
            <h3>{{ h.chart[0] }}</h3>
            <HourlyChart :values="h.chart[1](data)" :unit="h.chart[2]" :theme="theme" :peak="h.chart[3] === 'peak'" />
        </template>
        <p v-if="peak" class="peak"><template v-if="peak.v">คนใช้มากที่สุดช่วง <b>{{ peak.range }}</b> · <AnimatedNumber :value="peak.v" /> {{ peak.unit }}</template><template v-else>เดือนนี้ยังไม่มีผู้ใช้</template></p>

        <template v-for="(blk, bi) in h.extra(data)" :key="bi">
            <h3>{{ blk.title }}</h3>
            <HBars v-if="blk.type === 'bars'" :rows="blk.rows" :unit="blk.unit" />
            <ul v-else-if="blk.type === 'list'" class="list">
                <li v-for="(it, ii) in blk.items" :key="ii"><span>{{ it[0] }}</span><span><AnimatedNumber :value="it[1]" /></span></li>
            </ul>
        </template>

        </template>

        <div v-if="h.acts" class="acts">
            <template v-for="a in h.acts" :key="a.label ?? a">
                <a v-if="a.href" class="go-link" :href="a.href" target="_blank" rel="noopener">{{ a.label }} ↗</a>
                <button v-else-if="a.open" type="button" :disabled="!data[a.need ?? 'usage']" @click="emit(a.open)"><Icon :name="a.icon" /> {{ a.label }}</button>
                <button v-else type="button" @click="emit('action', a)">{{ a }}</button>
            </template>
        </div>
        <p class="src">เส้นประในโมเดลคือเส้นทางเดินจากประตูทางเข้า</p>
    </div>
</template>

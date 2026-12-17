<script setup>
import { computed } from 'vue';
import Icon from '@/Components/Icon.vue';
import HourlyChart from '@/dashboard/HourlyChart.vue';
import { HS, fmt, inside } from '@/dashboard/hotspots';
import { url } from '@/utils/url';

// แผงสถิติด้านขวา: ไม่ได้เลือกจุด = ภาพรวมวันนี้ · เลือกจุด = การ์ด กราฟ ส่วนเสริม ปุ่ม ของจุดนั้น
const props = defineProps({
    sel: { type: String, default: null },
    data: { type: Object, required: true },
    theme: { type: String, default: 'light' },
});
const emit = defineEmits(['select', 'action']);

const h = computed(() => (props.sel ? HS[props.sel] : null));
const floorRows = computed(() => Object.entries(props.data.gate.by_floor).map(([k, v]) => [`ชั้น ${k}`, v]));
const maxOf = (rows) => Math.max(...rows.map((r) => r[1]), 1);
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
        <img class="photo" :src="url('/img/dashboard/building.jpg')" alt="ภาพมุมสูงอาคารสำนักวิทยบริการ">
        <div class="tiles">
            <div class="tile">
                <span>ผู้เข้าใช้วันนี้</span>
                <b>{{ fmt(data.gate.in_today) }}<small>คน</small></b>
                <em>+{{ data.gate.vs_yesterday_pct }}% จากเมื่อวาน</em>
            </div>
            <div class="tile">
                <span>อยู่ในอาคารตอนนี้</span>
                <b>{{ fmt(inside(data)) }}<small>คน</small></b>
            </div>
        </div>
        <h3>ผู้เข้าใช้ต่อชั่วโมง (คน) · แท่งที่เน้นคือชั่วโมงปัจจุบัน</h3>
        <HourlyChart :values="data.gate.hourly" unit=" คน" :theme="theme" />
        <h3>คนในแต่ละชั้นตอนนี้</h3>
        <div class="hb">
            <div v-for="r in floorRows" :key="r[0]">
                <span>{{ r[0] }}</span><i><em :style="{ width: (r[1] / maxOf(floorRows)) * 100 + '%' }" /></i><span>{{ fmt(r[1]) }} คน</span>
            </div>
        </div>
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
                <p>{{ h.sub }}</p>
            </div>
            <button type="button" class="x" aria-label="ปิด" @click="emit('select', null)"><Icon name="x" :size="18" /></button>
        </div>
        <img v-if="h.img" class="photo" :src="url(h.img)" :alt="h.title">
        <div class="tiles">
            <div v-for="t in h.tiles(data)" :key="t[0]" class="tile">
                <span>{{ t[0] }}</span>
                <b>{{ t[1] }}<small v-if="t[2]">{{ t[2] }}</small></b>
                <em v-if="t[3]">{{ t[3] }}</em>
            </div>
        </div>
        <h3>{{ h.chart[0] }}</h3>
        <HourlyChart :values="h.chart[1](data)" :unit="h.chart[2]" :theme="theme" />

        <template v-for="(blk, bi) in h.extra(data)" :key="bi">
            <h3>{{ blk.title }}</h3>
            <div v-if="blk.type === 'bars'" class="hb">
                <div v-for="r in blk.rows" :key="r[0]">
                    <span>{{ r[0] }}</span><i><em :style="{ width: (r[1] / maxOf(blk.rows)) * 100 + '%' }" /></i><span>{{ fmt(r[1]) }} {{ blk.unit }}</span>
                </div>
            </div>
            <ul v-else-if="blk.type === 'list'" class="list">
                <li v-for="(it, ii) in blk.items" :key="ii"><span>{{ it[0] }}</span><span>{{ it[1] }}</span></li>
            </ul>
            <template v-else-if="blk.type === 'rooms'">
                <div class="rooms">
                    <div v-for="r in blk.list" :key="r[0]" :class="r[1]">{{ r[0] }}<small>{{ r[2] }}</small></div>
                </div>
                <div class="legend">
                    <span><i style="background: var(--ok)" />ว่าง</span>
                    <span><i style="background: var(--warn)" />มีจองเร็ว ๆ นี้</span>
                    <span><i style="background: var(--bad)" />กำลังใช้</span>
                </div>
            </template>
        </template>

        <div class="acts">
            <button v-for="a in h.acts" :key="a" type="button" @click="emit('action', a)">{{ a }}</button>
        </div>
        <p class="src">เส้นประในโมเดลคือเส้นทางเดินจากประตูทางเข้า · แหล่งข้อมูล: <code>{{ h.api }}</code><template v-if="data.mock"> · ข้อมูลจำลอง</template></p>
    </div>
</template>

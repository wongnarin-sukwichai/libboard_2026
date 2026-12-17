<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { Head } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';
import { notify } from '@/Components/FlashToast.vue';
import PinModal from '@/Components/PinModal.vue';
import StatsPanel from '@/dashboard/StatsPanel.vue';
import { createBuildingScene, FONT } from '@/dashboard/buildingScene';
import { HS, KC, kpis } from '@/dashboard/hotspots';

// หน้าแรกสาธารณะ: แดชบอร์ดโมเดลอาคาร 3D (ต้นแบบ ref/msu-library-dashboard)
// ข้อมูลมาจาก App\Support\DashboardData (ตอนนี้จำลอง) ดึงซ้ำทุก pollSeconds วินาที
// โหมด: การ์ดสีเข้ม / โฮโลแกรม (จำไว้ใน localStorage) · Kiosk (#kiosk ท้าย URL, ไม่มีการใช้งาน 90 วิ กลับหน้าแรก)
const props = defineProps({
    dashboard: { type: Object, required: true },
    pollSeconds: { type: Number, default: 10 },
});

const data = ref(props.dashboard);
const view = ref('all');
const sel = ref(null);
const pinFor = ref(null); // จุดที่ต้องใส่ PIN ก่อน (HS[k].locked) — เปิด modal แป้นตัวเลขแทนแผงสถิติ
const holo = ref(false);
const dark = ref(false);
const kiosk = ref(false);
const spin = ref(false);
const ready = ref(false);

const theme = computed(() => (holo.value ? 'holo' : dark.value ? 'dark' : 'light'));
const kpiList = computed(() => kpis(data.value));
const stageTitle = computed(() => (view.value === 'all' ? 'อาคารสำนักวิทยบริการ' : `อาคารสำนักวิทยบริการ · ชั้น ${view.value}`));
const hint = computed(() => (kiosk.value ? 'แตะหมุดตัวเลขเพื่อดูข้อมูล · ไม่มีการใช้งาน 90 วินาทีจะกลับหน้าแรก' : 'แตะหมุดตัวเลขหรือพื้นที่ในอาคารเพื่อดูสถิติ'));
const schema = computed(() => {
    const { gate, circulation, booths, nap, complab, carrels, rooms, lab } = data.value;
    return JSON.stringify({ gate, circulation, booths, nap, complab, carrels, rooms, lab }, null, 2);
});
const floors = [['all', 'ภาพรวม'], [2, 'ชั้น 2'], [3, 'ชั้น 3'], [4, 'ชั้น 4']];

const glEl = ref(null);
const tipEl = ref(null);
const kpisEl = ref(null);
const panelEl = ref(null);
let scene = null;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- เลือกจุด / ชั้น ---------- */
function select(k) {
    if (!k) {
        sel.value = null;
        scene?.setSelected(null);
        return;
    }
    if (HS[k].locked) {
        pinFor.value = k;
        return;
    }
    sel.value = k;
    const f = HS[k].floor;
    if (view.value !== f) {
        view.value = f;
        scene?.setView(f, false);
    }
    scene?.setSelected(k, true);
    if (window.innerWidth <= 1180) {
        setTimeout(() => panelEl.value?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), reduce ? 0 : 950);
    }
}
function setFloor(v) {
    if (v === 'all' || (sel.value && HS[sel.value].floor !== v)) select(null);
    view.value = v;
    scene?.setView(v);
}
function reset() {
    select(null);
    setFloor('all');
}

/* ---------- โหมดแสดงผล ---------- */
const save = (key, on) => {
    try {
        localStorage.setItem(key, on ? '1' : '0');
    } catch {
        /* โหมดส่วนตัวบางเบราว์เซอร์เขียนไม่ได้ */
    }
};
const load = (key, def = false) => {
    try {
        const v = localStorage.getItem(key);
        return v === null ? def : v === '1';
    } catch {
        return def;
    }
};
function setDark(on) {
    dark.value = on;
    document.body.classList.toggle('dash-dark', on);
}
function setHolo(on) {
    holo.value = on;
    document.body.classList.toggle('dash-holo', on);
    scene?.setHolo(on);
    nextTick(measure);
}
const toggleDark = () => (setDark(!dark.value), save('libdash-dark', dark.value));
const toggleHolo = () => (setHolo(!holo.value), save('libdash-holo', holo.value));
function toggleSpin() {
    spin.value = !spin.value;
    scene?.setAutoRotate(spin.value);
}

/* ---------- Kiosk ---------- */
let idleTimer = null;
function idle() {
    clearTimeout(idleTimer);
    if (!kiosk.value) return;
    if (scene?.getAutoRotate() && !spin.value) scene.setAutoRotate(false);
    idleTimer = setTimeout(() => {
        reset();
        scene?.setAutoRotate(true);
    }, 90000);
}
function setKiosk(on) {
    kiosk.value = on;
    document.body.classList.toggle('dash-kiosk', on);
    idle();
    setTimeout(() => {
        measure();
        scene?.resize();
    }, 50);
}
function toggleKiosk() {
    const on = !kiosk.value;
    history.replaceState(history.state, '', on ? '#kiosk' : window.location.pathname + window.location.search);
    setKiosk(on);
}
const onHash = () => setKiosk(window.location.hash === '#kiosk');

/* ---------- ขนาดแถบหัว/KPI สำหรับโหมดโฮโลแกรม (โมเดลเต็มจอด้านหลัง) ---------- */
function measure() {
    const rs = document.documentElement.style;
    rs.setProperty('--hdr', `${document.querySelector('.site-top')?.offsetHeight ?? 68}px`);
    rs.setProperty('--kpiH', `${kpisEl.value?.offsetHeight ?? 130}px`);
}

/* ---------- ข้อมูล ---------- */
let pollTimer = null;
async function refresh() {
    if (document.hidden) return;
    try {
        const res = await fetch('/data/dashboard', { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (!res.ok) return;
        data.value = await res.json();
        scene?.applyRooms(data.value.rooms.list);
    } catch {
        /* เครือข่ายสะดุด: รอบหน้าค่อยลองใหม่ */
    }
}

/* ---------- ปุ่มในแผง / คัดลอก JSON ---------- */
const onAction = (a) => notify('info', `“${a}” จะทำงานได้เมื่อเชื่อม API จริง`);
async function copySchema() {
    try {
        await navigator.clipboard.writeText(schema.value); // ใช้ได้เฉพาะ HTTPS หรือ localhost
        notify('success', 'คัดลอก JSON แล้ว');
    } catch {
        notify('error', 'คัดลอกไม่ได้ในหน้านี้ ให้เลือกข้อความแล้วคัดลอกเอง');
    }
}

let headerRO = null;
onMounted(async () => {
    document.body.classList.add('dash-body');
    setDark(load('libdash-dark'));
    // ค่าเริ่มต้น: โฮโลแกรมเปิด (ถ้าผู้ใช้เคยปิดไว้ จำค่าใน localStorage) · หมุนอัตโนมัติเปิดทุกครั้งที่เข้าหน้า (ผู้ใช้ตั้ง 2026-12-17)
    if (load('libdash-holo', true)) setHolo(true);
    setKiosk(window.location.hash === '#kiosk');
    window.addEventListener('hashchange', onHash);
    ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, idle, { passive: true }));

    headerRO = new ResizeObserver(measure);
    const hdr = document.querySelector('.site-top');
    if (hdr) headerRO.observe(hdr);
    if (kpisEl.value) headerRO.observe(kpisEl.value);
    measure();

    // รอฟอนต์ก่อนสร้างโมเดล (ป้ายชื่อห้องวาดลง canvas ด้วยฟอนต์นี้) ไม่เกิน 2.5 วินาที
    await Promise.race([document.fonts.load(`700 56px ${FONT}`), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
    if (!glEl.value) return; // ออกจากหน้าไปก่อนโหลดเสร็จ
    scene = createBuildingScene({
        container: glEl.value,
        tip: tipEl.value,
        hotspots: HS,
        onPick: select,
        getKpiHeight: () => kpisEl.value?.offsetHeight ?? 130,
    });
    scene.applyRooms(data.value.rooms.list);
    if (holo.value) scene.setHolo(true);
    spin.value = true;
    scene.setAutoRotate(true);
    ready.value = true;

    pollTimer = setInterval(refresh, props.pollSeconds * 1000);
});

onBeforeUnmount(() => {
    clearInterval(pollTimer);
    clearTimeout(idleTimer);
    headerRO?.disconnect();
    window.removeEventListener('hashchange', onHash);
    ['pointerdown', 'keydown'].forEach((t) => document.removeEventListener(t, idle));
    scene?.dispose();
    scene = null;
    document.body.classList.remove('dash-body', 'dash-dark', 'dash-holo', 'dash-kiosk');
});
</script>

<template>
    <Head title="หน้าแรก" />
    <PinModal v-if="pinFor" :title="HS[pinFor].title" :sub="`หมุด ${HS[pinFor].n} · ใส่ PIN 4 หลัก`" :action="HS[pinFor].locked" @close="pinFor = null" />

    <!-- ปุ่มบนแถบหัว (ใน PublicLayout) -->
    <Teleport defer to="#header-tools">
        <button type="button" class="kbtn" :aria-pressed="dark" @click="toggleDark"><Icon name="moon" /> การ์ดสีเข้ม</button>
        <button type="button" class="kbtn" :aria-pressed="kiosk" @click="toggleKiosk"><Icon name="kiosk" /> โหมด Kiosk</button>
    </Teleport>

    <div class="dash">
        <section ref="kpisEl" class="kpis">
            <button v-for="(k, i) in kpiList" :key="i" type="button" class="kpi" :style="{ '--c': KC[k[0]] }" @click="select(k[0])">
                <span><i class="kd" />{{ k[1] }}</span>
                <b>{{ k[2] }}</b>
                <em v-html="k[3]" />
            </button>
        </section>

        <main class="wrap">
            <section class="stage">
                <div ref="glEl" class="gl" />
                <Transition name="fade">
                    <div v-if="!ready" class="loading">กำลังสร้างโมเดลอาคาร…</div>
                </Transition>
                <div class="bar">
                    <div class="seg" role="group" aria-label="เลือกชั้น">
                        <button v-for="f in floors" :key="f[0]" type="button" :aria-pressed="view === f[0]" @click="setFloor(f[0])">{{ f[1] }}</button>
                    </div>
                    <div class="seg">
                        <button type="button" :aria-pressed="holo" @click="toggleHolo"><Icon name="cube" /> โฮโลแกรม</button>
                        <button type="button" :aria-pressed="spin" @click="toggleSpin"><Icon :name="spin ? 'pause' : 'play'" /> หมุน</button>
                        <button type="button" aria-pressed="false" @click="reset"><Icon name="reset" /> รีเซ็ต</button>
                    </div>
                </div>
                <div class="ttl">
                    <Transition name="fade" mode="out-in">
                        <h1 :key="stageTitle">{{ stageTitle }}</h1>
                    </Transition>
                    <p>{{ hint }}</p>
                </div>
                <div ref="tipEl" class="tip" />
            </section>

            <aside ref="panelEl" class="panel" aria-live="polite" :style="{ '--c': sel ? KC[sel] : '#38d6ff' }">
                <Transition name="fade" mode="out-in">
                    <StatsPanel :key="sel ?? 'overview'" :sel="sel" :data="data" :theme="theme" @select="select" @action="onAction" />
                </Transition>
            </aside>
        </main>

        <section class="api">
            <p class="note">
                <template v-if="data.mock">ตัวเลขทั้งหมดเป็นข้อมูลจำลอง ระหว่างรอเชื่อม API จริง · </template>
                อัปเดตทุก {{ pollSeconds }} วินาที · สัดส่วนอาคารประมาณจากภาพโดรนและผังพื้น
            </p>
            <details>
                <summary>รูปแบบข้อมูลที่ API ควรส่งมา (สำหรับฝ่าย IT)</summary>
                <p>
                    แดชบอร์ดอ่านค่าจากออบเจกต์เดียว (<code>GET /data/dashboard</code>) เมื่อมี API จริง ให้แต่ละระบบส่ง JSON ตามโครงนี้
                    แล้วแทนที่ข้อมูลจำลองใน <code>App\Support\DashboardData</code> ได้ทันที (ค่ารายชั่วโมงคือช่วง 08:00–20:00 รวม 13 ช่อง)
                </p>
                <div class="acts">
                    <button type="button" @click="copySchema"><Icon name="copy" /> คัดลอก JSON</button>
                </div>
                <pre><code>{{ schema }}</code></pre>
            </details>
        </section>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Head } from '@inertiajs/vue3';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';
import Icon from '@/Components/Icon.vue';
import { notify } from '@/Components/FlashToast.vue';
import PinModal from '@/Components/PinModal.vue';
import StatsPanel from '@/dashboard/StatsPanel.vue';
import UsageModal from '@/dashboard/UsageModal.vue';
import ComputerModal from '@/dashboard/ComputerModal.vue';
import PersonnelModal from '@/dashboard/PersonnelModal.vue';
import GateModal from '@/dashboard/GateModal.vue';
import TrainingModal from '@/dashboard/TrainingModal.vue';
import { usePersonnel } from '@/dashboard/usePersonnel';
import { exportState } from '@/composables/exportState';
import { createBuildingScene, FONT } from '@/dashboard/buildingScene';
import { HS, KC, kpis } from '@/dashboard/hotspots';

// หน้าแรกสาธารณะ: แดชบอร์ดโมเดลอาคาร 3D (ต้นแบบ ref/msu-library-dashboard)
// ข้อมูลมาจาก App\Support\DashboardData (ระบบประตู / LibRoom / คอมพิวเตอร์ / E-TRAINING = จริง ที่เหลือจำลอง) ดึงซ้ำทุก pollSeconds วินาที
// โหมด: การ์ดสีเข้ม / โฮโลแกรม (จำไว้ใน localStorage) · Kiosk (#kiosk ท้าย URL, ไม่มีการใช้งาน 90 วิ กลับหน้าแรก)
const props = defineProps({
    dashboard: { type: Object, required: true },
    pollSeconds: { type: Number, default: 10 },
    secretaryOpen: { type: Boolean, default: false }, // ใส่ PIN เลขานุการแล้วในเบราว์เซอร์นี้ (คุกกี้ session)
});

const data = ref(props.dashboard);
const view = ref('all');
const sel = ref(null);
const pin = ref(null); // { key, tab, title, sub, action } — จุดที่ต้องใส่ PIN ก่อน ถูกแล้วเปิดแผงที่แท็บนั้น
const tab = ref(null); // แท็บในแผงของจุดที่มี HS.tabs (2C)
const usageOpen = ref(false); // หน้าต่างสถิติระบบ LibRoom (ปุ่มในแผง 3A/3B/4B)
const computersOpen = ref(false); // หน้าต่างสถิติคอมพิวเตอร์ (ปุ่มในแผง 3C)
const personnelOpen = ref(false); // หน้าต่างสถิติงานบุคคล (ปุ่มในแท็บ "บุคคล" ของ 2C)
const gateOpen = ref(false); // หน้าต่างสถิติผู้เข้าใช้ (ปุ่มในแผง 2A)
const trainingOpen = ref(false); // หน้าต่างสถิติ E-TRAINING (ปุ่มในแผง 4D)
const secOpen = ref(props.secretaryOpen); // PIN เลขานุการ: ใส่ครั้งเดียวจำจนปิดเบราว์เซอร์ (ผู้ใช้ตกลง 2026-12-23)
const holo = ref(false);
const dark = ref(false);
const kiosk = ref(false);
const spin = ref(false);
const ready = ref(false);

const theme = computed(() => (holo.value ? 'holo' : dark.value ? 'dark' : 'light'));
const kpiList = computed(() => kpis(data.value));
const stageTitle = computed(() => (view.value === 'all' ? 'อาคารสำนักวิทยบริการ' : `อาคารสำนักวิทยบริการ · ชั้น ${view.value}`));
const hint = computed(() => (kiosk.value ? 'แตะหมุดตัวเลขเพื่อดูข้อมูล · ไม่มีการใช้งาน 90 วินาทีจะกลับหน้าแรก' : 'แตะหมุดตัวเลขหรือพื้นที่ในอาคารเพื่อดูสถิติ'));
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
    if (HS[k].locked) return openLocked(k);
    show(k);
}
// จุดที่ล็อก: แผงเปิดอยู่แล้ว = แค่สลับแท็บ · ใส่ PIN แล้ว (จำจนปิดเบราว์เซอร์) = เปิดเลย · ยังไม่ใส่ = ถาม PIN ก่อน
function openLocked(k, t = null) {
    if (sel.value === k) {
        if (t) tab.value = t;
        return;
    }
    if (secOpen.value) {
        tab.value = t ?? HS[k].tabs?.[0].key ?? null;
        return show(k);
    }
    const want = HS[k].tabs?.find((x) => x.key === t);
    pin.value = {
        key: k,
        tab: t ?? HS[k].tabs?.[0].key ?? null,
        title: want ? `งาน${want.label}` : HS[k].title,
        sub: `หมุด ${HS[k].n} · ใส่ PIN 4 หลัก`,
        action: HS[k].locked,
    };
}
function onPin() {
    secOpen.value = true;
    tab.value = pin.value.tab;
    show(pin.value.key);
}
function show(k) {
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
// สถิติงานบุคคล: โหลดเมื่อเปิดแท็บ "บุคคล" เท่านั้น · 401 = PIN เลขานุการถูกเปลี่ยน → ปิดแผง ต้องใส่ใหม่
const personnel = usePersonnel(() => sel.value === 'secretary' && tab.value === 'personnel', () => {
    secOpen.value = false;
    personnelOpen.value = false;
    select(null);
});
// โหมด kiosk ไม่มีการใช้งาน 90 วิ: ล็อก PIN เลขานุการกลับ (เครื่องสาธารณะ ไม่ปิดเบราว์เซอร์ คนถัดไปต้องไม่เห็นข้อมูลต่อ)
function lockSecretary() {
    if (!secOpen.value) return;
    secOpen.value = false;
    const xsrf = decodeURIComponent(document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)?.[1] ?? '');
    fetch('/secretary/lock', { method: 'POST', headers: { Accept: 'application/json', 'X-XSRF-TOKEN': xsrf } }).catch(() => {});
}
function reset() {
    pin.value = null;
    usageOpen.value = false;
    computersOpen.value = false;
    personnelOpen.value = false;
    gateOpen.value = false;
    trainingOpen.value = false;
    select(null);
    setFloor('all');
}

/* ---------- เมนูลอยซ้าย (ผู้ใช้ขอ 2026-12-18 แบบ mskresilience) ----------
 * หน้าแรก = รีเซ็ตกลับภาพรวม · งานนโยบายและแผน / งานบุคคล = แผง 2C ที่แท็บนั้น (PIN เดียวกัน) */
const navItems = [
    { key: 'home', icon: 'home', label: 'หน้าแรก', go: reset },
    { key: 'plan', icon: 'plan', label: 'งานนโยบายและแผน', go: () => openLocked('secretary', 'plan') },
    { key: 'personnel', icon: 'personnel', label: 'งานบุคคล', go: () => openLocked('secretary', 'personnel') },
];
const navActive = computed(() => pin.value?.tab ?? (sel.value === 'secretary' ? tab.value : null) ?? (view.value === 'all' && !sel.value ? 'home' : null));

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
const toggleHolo = () => setHolo(!holo.value);
function toggleSpin() {
    spin.value = !spin.value;
    scene?.setAutoRotate(spin.value);
}

/* ---------- Kiosk ---------- */
// เปิด modal แล้วโมเดลหยุดหมุน ปิดแล้วหมุนต่อเอง (ผู้ใช้ขอ 2026-12-21)
watch(() => usageOpen.value || computersOpen.value || personnelOpen.value || gateOpen.value || trainingOpen.value || !!pin.value, (open) => scene?.holdRotate(open));
let idleTimer = null;
function idle() {
    clearTimeout(idleTimer);
    if (!kiosk.value) return;
    if (scene?.getAutoRotate() && !spin.value) scene.setAutoRotate(false);
    idleTimer = setTimeout(() => {
        reset();
        lockSecretary();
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
        if (res.status === 401) return window.location.reload(); // PIN หน้าแรกถูกเปลี่ยน / ออกจากระบบ → กลับหน้าใส่ PIN
        if (!res.ok) return;
        data.value = await res.json();
    } catch {
        /* เครือข่ายสะดุด: รอบหน้าค่อยลองใหม่ */
    }
}

/* ---------- ปุ่มในแผง ---------- */
const onAction = (a) => notify('info', `“${a}” จะทำงานได้เมื่อเชื่อม API จริง`);

let headerRO = null;
onMounted(async () => {
    document.body.classList.add('dash-body');
    setDark(load('libdash-dark'));
    // ค่าเริ่มต้น (ผู้ใช้ตั้ง 2026-12-24): เข้าหน้าแล้วเป็นโฮโลแกรมทุกครั้ง (ไม่จำค่าที่เคยปิด) · ไม่หมุนอัตโนมัติ (กดปุ่ม "หมุน" เอง · kiosk ว่าง 90 วิยังหมุนเอง)
    setHolo(true);
    setKiosk(window.location.hash === '#kiosk');
    window.addEventListener('hashchange', onHash);
    ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, idle, { passive: true }));

    refresh(); // ดึงทันทีครั้งแรก (server จะไปดึง LibRoom ใหม่ถ้าข้อมูลเก่าเกิน 10 นาที)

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
    if (holo.value) scene.setHolo(true);
    spin.value = false;
    scene.setAutoRotate(false);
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
    <PinModal v-if="pin" :title="pin.title" :sub="pin.sub" :action="pin.action" @success="onPin" @close="pin = null" />

    <UsageModal :holo="holo && !exportState.busy" v-if="usageOpen && data.usage" :usage="data.usage" @close="usageOpen = false" />
    <ComputerModal :holo="holo && !exportState.busy" v-if="computersOpen && data.complab" :current="data.complab" @close="computersOpen = false" />
    <PersonnelModal :holo="holo" v-if="personnelOpen && personnel.state.stats" :current="personnel.state.stats" @close="personnelOpen = false" />
    <GateModal :holo="holo && !exportState.busy" v-if="gateOpen && data.gate" :current="data.gate" @close="gateOpen = false" />
    <TrainingModal :holo="holo && !exportState.busy" v-if="trainingOpen && data.a410" :current="data.a410" @close="trainingOpen = false" />

    <!-- ปุ่มบนแถบหัว (ใน PublicLayout) -->
    <Teleport defer to="#header-tools">
        <button type="button" class="kbtn" :aria-pressed="dark" @click="toggleDark"><Icon name="moon" /> การ์ดสีเข้ม</button>
        <button type="button" class="kbtn" :aria-pressed="kiosk" @click="toggleKiosk"><Icon name="kiosk" /> โหมด Kiosk</button>
    </Teleport>

    <div class="dash">
        <section ref="kpisEl" class="kpis">
            <button v-for="(k, i) in kpiList" :key="i" type="button" class="kpi" :style="{ '--c': KC[k[0]] }" @click="select(k[0])">
                <span><i class="kd" />{{ k[1] }}</span>
                <b><AnimatedNumber :value="k[2]" /></b>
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
                <nav class="fnav" aria-label="เมนูหลัก">
                    <button
                        v-for="m in navItems"
                        :key="m.key"
                        type="button"
                        :aria-label="m.label"
                        :aria-current="navActive === m.key ? 'page' : undefined"
                        @click="m.go"
                    >
                        <Icon :name="m.icon" />
                        <span class="fnav-tip">{{ m.label }}</span>
                    </button>
                </nav>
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
                    <StatsPanel :key="sel ?? 'overview'" :sel="sel" :data="data" :theme="theme" :tab="tab" @tab="tab = $event" @select="select" @action="onAction" @usage="usageOpen = true" @computers="computersOpen = true" @gate="gateOpen = true" @training="trainingOpen = true" :personnel="personnel.state" @personnel="personnelOpen = true" />
                </Transition>
            </aside>
        </main>
    </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useForm } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';

// แป้นตัวเลข PIN 4 หลัก — กดปุ่มหรือพิมพ์จากคีย์บอร์ด (0–9, Backspace, Enter · ไม่รับตอนพิมพ์ในช่องกรอกอื่น เช่น modal เข้าสู่ระบบ)
// ครบ 4 หลักส่งตรวจเอง → จุด 4 จุดกลายเป็น loading (จุดทองเด้งเป็นคลื่น + ข้อความตัวใหญ่ ผู้ใช้ขอ 2026-12-23 แทนแถบบนจอที่มองไม่เห็น)
//   ถูก = ข้อความเปลี่ยนเป็น doneText แล้ว emit success (แสดง loading อย่างน้อย MIN_MS ไม่ให้วาบ) · ผิด = จุดว่าง + สั่น + ข้อความผิดพลาด
// json = ส่งด้วย fetch แทน Inertia (PIN หน้าแรก: ให้ loading ค้างไว้ระหว่างที่หน้าแม่โหลดหน้าแดชบอร์ดต่อ)
// ใช้ใน PinModal (หมุด 2C) และ Pages/HomeLock.vue (PIN หน้าแรก)
const props = defineProps({
    action: { type: String, required: true },
    doneText: { type: String, default: 'กำลังเปิดข้อมูล…' },
    json: { type: Boolean, default: false },
});
const emit = defineEmits(['success']);

const LEN = 4;
const MIN_MS = 600;
const shake = ref(false);
const phase = ref('idle'); // idle | checking | done
const busy = computed(() => phase.value !== 'idle');
const form = useForm({ pin: '' });

const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
let started = 0;

async function succeed() {
    await wait(MIN_MS - (performance.now() - started));
    phase.value = 'done';
    await wait(350); // ให้เห็นข้อความ doneText
    emit('success');
}
async function fail(message) {
    await wait(MIN_MS - (performance.now() - started));
    phase.value = 'idle';
    form.reset('pin');
    if (message) form.setError('pin', message);
    shake.value = false;
    requestAnimationFrame(() => (shake.value = true));
}

const xsrf = () => decodeURIComponent(document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)?.[1] ?? '');
async function sendJson() {
    try {
        const res = await fetch(props.action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() },
            body: JSON.stringify({ pin: form.pin }),
        });
        if (res.ok) return succeed();
        const body = await res.json().catch(() => ({}));
        fail(body.errors?.pin?.[0] ?? (res.status === 429 ? 'ลองหลายครั้งเกินไป กรุณารอสักครู่' : 'ตรวจสอบ PIN ไม่สำเร็จ กรุณาลองใหม่'));
    } catch {
        fail('เชื่อมต่อไม่ได้ กรุณาลองใหม่');
    }
}

function submit() {
    if (form.pin.length !== LEN || busy.value) return;
    form.clearErrors();
    started = performance.now();
    phase.value = 'checking';
    if (props.json) return sendJson();
    form.post(props.action, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: succeed,
        onError: () => fail(),
    });
}
function press(d) {
    if (busy.value || form.pin.length >= LEN) return;
    form.clearErrors();
    form.pin += d;
    if (form.pin.length === LEN) submit();
}
const back = () => !busy.value && (form.pin = form.pin.slice(0, -1));
const clear = () => !busy.value && (form.pin = '');

function onKey(e) {
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') back();
    else if (e.key === 'Enter') submit();
    else return;
    e.preventDefault();
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const status = computed(() => (phase.value === 'done' ? props.doneText : phase.value === 'checking' ? 'กำลังตรวจสอบ…' : ''));
</script>

<template>
    <div>
        <div
            class="pin-dots"
            :class="{ 'pin-shake': shake, 'pin-wave': busy }"
            role="status"
            :aria-label="busy ? status : `ใส่แล้ว ${form.pin.length} จาก ${LEN} หลัก`"
            @animationend="(e) => e.target === e.currentTarget && (shake = false)"
        >
            <i v-for="i in LEN" :key="i" :class="{ on: busy || i <= form.pin.length }" :style="{ animationDelay: `${(i - 1) * 0.12}s` }" />
        </div>
        <p v-if="busy" class="pin-status" aria-live="polite">{{ status }}</p>
        <p v-else class="field-error h-7 text-center leading-7">{{ form.errors.pin }}</p>

        <div class="mt-2 grid grid-cols-3 gap-2.5 transition-opacity duration-200" :class="{ 'pointer-events-none opacity-35': busy }">
            <button v-for="k in keys" :key="k" type="button" class="pin-key" :disabled="busy" @click="press(k)">{{ k }}</button>
            <button type="button" class="pin-key text-sm" :disabled="busy" @click="clear">ล้าง</button>
            <button type="button" class="pin-key" :disabled="busy" @click="press('0')">0</button>
            <button type="button" class="pin-key" aria-label="ลบ" :disabled="busy" @click="back"><Icon name="backspace" :size="20" /></button>
        </div>
    </div>
</template>

<style scoped>
.pin-dots {
    display: flex;
    justify-content: center;
    gap: 14px;
    padding: 6px 0 10px;
}
.pin-dots i {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid var(--color-ink);
    transition: background-color 0.15s, border-color 0.15s;
}
.pin-dots i.on {
    background: var(--color-gold-500);
}
/* loading: จุดทั้ง 4 เป็นสีทองเด้งเป็นคลื่น */
.pin-wave i {
    border-color: var(--color-gold-500);
    animation: pin-bounce 0.9s ease-in-out infinite;
}
@keyframes pin-bounce {
    0%, 60%, 100% { transform: translateY(0); }
    30% { transform: translateY(-12px); }
}
.pin-status {
    height: 28px;
    line-height: 28px;
    text-align: center;
    font-size: 18px;
    font-weight: 700;
    color: var(--color-ink);
}
.pin-key {
    height: 56px;
    border-radius: 14px;
    background: var(--color-soft);
    font-size: 22px;
    font-weight: 700;
    display: grid;
    place-items: center;
    transition: background-color 0.15s, transform 0.08s;
}
.pin-key:hover:not(:disabled) {
    background: var(--color-gold-100);
}
.pin-key:active:not(:disabled) {
    background: var(--color-gold-500);
    transform: scale(0.96);
}
.pin-key:disabled {
    cursor: default;
}
.pin-shake {
    animation: pin-shake 0.4s;
}
@keyframes pin-shake {
    20%, 60% { transform: translateX(-8px); }
    40%, 80% { transform: translateX(8px); }
}
@media (prefers-reduced-motion: reduce) {
    .pin-shake,
    .pin-wave i { animation: none; }
}
</style>

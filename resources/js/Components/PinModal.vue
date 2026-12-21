<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useForm } from '@inertiajs/vue3';
import Modal from '@/Components/Modal.vue';
import Icon from '@/Components/Icon.vue';

// แป้นตัวเลข PIN 4 หลัก (หมุด 2C สำนักงานเลขานุการ) — กดปุ่มหรือพิมพ์จากคีย์บอร์ด (0–9, Backspace, Enter)
// ครบ 4 หลักส่งตรวจอัตโนมัติที่ POST /secretary/pin · ถูก = server ส่ง flash success แล้วปิด + emit success (Home เปิดแผง) · ผิด = แสดงใต้จุด + สั่น
const props = defineProps({
    title: { type: String, default: 'ใส่ PIN' },
    sub: { type: String, default: '' },
    action: { type: String, default: '/secretary/pin' },
});
const emit = defineEmits(['close', 'success']);

const LEN = 4;
const modal = ref(null);
const shake = ref(false);
const form = useForm({ pin: '' });

function submit() {
    if (form.pin.length !== LEN || form.processing) return;
    form.post(props.action, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
            emit('success');
            modal.value?.close();
        },
        onError: () => {
            form.reset('pin');
            shake.value = false;
            requestAnimationFrame(() => (shake.value = true));
        },
    });
}
function press(d) {
    if (form.processing || form.pin.length >= LEN) return;
    form.clearErrors();
    form.pin += d;
    if (form.pin.length === LEN) submit();
}
const back = () => !form.processing && (form.pin = form.pin.slice(0, -1));
const clear = () => !form.processing && (form.pin = '');

function onKey(e) {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') back();
    else if (e.key === 'Enter') submit();
    else return;
    e.preventDefault();
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
</script>

<template>
    <Modal ref="modal" :title="title" width="max-w-xs" @close="emit('close')">
        <p v-if="sub" class="-mt-1 mb-4 flex items-center justify-center gap-2 text-sm text-muted"><Icon name="lock" /> {{ sub }}</p>

        <div class="pin-dots" :class="{ 'pin-shake': shake }" role="status" :aria-label="`ใส่แล้ว ${form.pin.length} จาก ${LEN} หลัก`" @animationend="shake = false">
            <i v-for="i in LEN" :key="i" :class="{ on: i <= form.pin.length }" />
        </div>
        <p class="field-error h-5 text-center">{{ form.errors.pin }}</p>

        <div class="mt-2 grid grid-cols-3 gap-2.5">
            <button v-for="k in keys" :key="k" type="button" class="pin-key" :disabled="form.processing" @click="press(k)">{{ k }}</button>
            <button type="button" class="pin-key text-sm" :disabled="form.processing" @click="clear">ล้าง</button>
            <button type="button" class="pin-key" :disabled="form.processing" @click="press('0')">0</button>
            <button type="button" class="pin-key" aria-label="ลบ" :disabled="form.processing" @click="back"><Icon name="backspace" :size="20" /></button>
        </div>
    </Modal>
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
    transition: background-color 0.15s;
}
.pin-dots i.on {
    background: var(--color-gold-500);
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
    opacity: 0.5;
}
.pin-shake {
    animation: pin-shake 0.4s;
}
@keyframes pin-shake {
    20%, 60% { transform: translateX(-8px); }
    40%, 80% { transform: translateX(8px); }
}
@media (prefers-reduced-motion: reduce) {
    .pin-shake { animation: none; }
}
</style>

<script setup>
import { reactive, ref } from 'vue';
import { Head, useForm } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';

// ตั้งค่า PIN (admin เท่านั้น): PIN หน้าแรก (เข้าชมแดชบอร์ด) + PIN สำนักงานเลขานุการ (หมุด 2C)
// admin กดรูปตาดู PIN ปัจจุบันได้ · เปลี่ยน PIN หน้าแรกแล้วทุกเครื่องที่ใส่ PIN เดิมต้องใส่ใหม่
defineProps({ pins: { type: Array, required: true } });

const NOTES = {
    home: 'ผู้เข้าชมทุกคนต้องใส่ก่อนเห็นหน้าแรก (จำไว้จนปิดเบราว์เซอร์) · ผู้ที่ล็อกอินอยู่ไม่ต้องใส่',
    secretary: 'ใส่ทุกครั้งที่เปิดแผงสำนักงานเลขานุการ (งานนโยบายและแผน / งานบุคคล)',
};

const shown = reactive({});
const editing = ref(null);
const modal = ref(null);
const form = useForm({ pin: '', pin_confirmation: '' });

function open(p) {
    form.reset();
    form.clearErrors();
    editing.value = p;
}
const digits = (v) => v.replace(/\D/g, '').slice(0, 4);
function submit() {
    form.put(`/admin/pins/${editing.value.key}`, { preserveScroll: true, onSuccess: () => modal.value?.close() });
}
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
</script>

<template>
    <Head title="ตั้งค่า PIN" />

    <div>
        <h1 class="text-[26px] font-bold">ตั้งค่า PIN</h1>
        <p class="text-[15px] text-muted">PIN ตัวเลข 4 หลักที่ใช้บนหน้าแรก · เก็บแบบเข้ารหัส เห็นได้เฉพาะ admin</p>
    </div>

    <div class="mt-5 grid gap-4 md:grid-cols-2">
        <div v-for="p in pins" :key="p.key" class="card flex flex-col p-5">
            <div class="flex items-start gap-3">
                <div class="grid size-10 shrink-0 place-items-center rounded-full bg-gold-100 text-ink"><Icon :name="p.key === 'home' ? 'home' : 'lock'" /></div>
                <div class="min-w-0">
                    <h2 class="text-lg font-bold">{{ p.label }}</h2>
                    <p class="text-sm text-muted">{{ NOTES[p.key] }}</p>
                </div>
            </div>

            <div class="mt-4 flex items-center gap-2">
                <span class="rounded-xl bg-soft px-4 py-2 font-mono text-2xl font-bold tracking-[0.35em]">
                    {{ p.value ? (shown[p.key] ? p.value : '••••') : '—' }}
                </span>
                <button
                    v-if="p.value"
                    type="button"
                    class="btn-ghost h-9 px-2.5"
                    :aria-label="shown[p.key] ? 'ซ่อน PIN' : 'แสดง PIN'"
                    :title="shown[p.key] ? 'ซ่อน PIN' : 'แสดง PIN'"
                    @click="shown[p.key] = !shown[p.key]"
                >
                    <Icon :name="shown[p.key] ? 'eye-off' : 'eye'" />
                </button>
                <span v-if="!p.value" class="pill bg-red-100 text-red-700">ยังไม่ได้ตั้ง · ใส่ผ่านไม่ได้</span>
            </div>

            <div class="mt-auto flex flex-wrap items-end justify-between gap-2 pt-4">
                <p class="text-xs text-muted">เปลี่ยนล่าสุด {{ fmtDate(p.updated_at) }}<template v-if="p.updated_by"> · โดย {{ p.updated_by }}</template></p>
                <button type="button" class="btn-primary" @click="open(p)"><Icon name="key" /> เปลี่ยน PIN</button>
            </div>
        </div>
    </div>

    <Modal v-if="editing" ref="modal" :title="`เปลี่ยน PIN ${editing.label}`" width="max-w-sm" @close="editing = null">
        <form id="pin-form" class="space-y-4" @submit.prevent="submit">
            <div>
                <label for="pin-new" class="label">PIN ใหม่ (ตัวเลข 4 หลัก)</label>
                <input
                    id="pin-new"
                    :value="form.pin"
                    class="input font-mono text-lg tracking-[0.3em]"
                    inputmode="numeric"
                    autocomplete="off"
                    maxlength="4"
                    required
                    @input="form.pin = digits($event.target.value); $event.target.value = form.pin"
                >
                <p v-if="form.errors.pin" class="field-error">{{ form.errors.pin }}</p>
            </div>
            <div>
                <label for="pin-confirm" class="label">ยืนยัน PIN ใหม่</label>
                <input
                    id="pin-confirm"
                    :value="form.pin_confirmation"
                    class="input font-mono text-lg tracking-[0.3em]"
                    inputmode="numeric"
                    autocomplete="off"
                    maxlength="4"
                    required
                    @input="form.pin_confirmation = digits($event.target.value); $event.target.value = form.pin_confirmation"
                >
            </div>
            <p v-if="editing.key === 'home'" class="rounded-xl bg-gold-100 px-3 py-2 text-sm">บันทึกแล้ว ทุกเครื่องที่เคยใส่ PIN เดิมต้องใส่ใหม่</p>
        </form>
        <template #footer="{ close }">
            <button type="button" class="btn-outline" @click="close">ยกเลิก</button>
            <button type="submit" form="pin-form" class="btn-primary" :disabled="form.processing">บันทึก</button>
        </template>
    </Modal>
</template>

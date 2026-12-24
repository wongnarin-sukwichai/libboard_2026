<script setup>
import { ref } from 'vue';
import { Head, router, useForm } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';

// เชื่อมต่อระบบ (admin เท่านั้น): URL + token ของระบบที่ LibBoard ดึงสถิติ
// token แสดงแค่ 4 ตัวท้าย · บันทึก = ทดสอบเรียกจริงก่อน ไม่ผ่านไม่บันทึก · เปลี่ยน URL ต้องใส่ token ใหม่
// รอบดึงอัตโนมัติแยกระบบ (วินาที · 0 = ดึงเมื่อกดปุ่มเท่านั้น) บันทึกทันทีที่เลือก
// ระบบประตู: user + รหัสผ่าน (Basic Auth), เลือกดึงทุก 10/30 วิได้, จำกัดช่วงเวลาดึงอัตโนมัติได้ (ผู้ใช้ตกลง 2026-12-24)
defineProps({
    sources: { type: Array, required: true },
});

const editing = ref(null);
const modal = ref(null);
const form = useForm({ url: '', token: '', user: '' });
const busy = ref(null); // key ของระบบที่กำลังดึงข้อมูลใหม่

function open(s) {
    form.defaults({ url: s.url ?? '', token: '', user: s.user ?? '' });
    form.reset();
    form.clearErrors();
    editing.value = s;
}
const urlChanged = () => editing.value?.url && form.url.replace(/\/+$/, '') !== editing.value.url.replace(/\/+$/, '');
function submit() {
    form.put(`/admin/connections/${editing.value.key}`, { preserveScroll: true, onSuccess: () => modal.value?.close() });
}
function refresh(s) {
    busy.value = s.key;
    router.post(`/admin/connections/${s.key}/refresh`, {}, { preserveScroll: true, onFinish: () => (busy.value = null) });
}
const intervalText = (v) => (v === 0 ? 'ดึงเมื่อกดปุ่มเท่านั้น' : v < 60 ? `ทุก ${v} วินาที` : `ทุก ${v / 60} นาที`);
function changeInterval(s, e) {
    const seconds = Number(e.target.value);
    router.put(`/admin/connections/${s.key}/interval`, { seconds }, {
        preserveScroll: true,
        onError: () => (e.target.value = s.interval),
    });
}
// ช่วงเวลาดึงอัตโนมัติ (ระบบประตู) · เว้นว่างทั้งสองช่อง = ตลอดเวลา
const hours = ref({});
const hoursOf = (s) => (hours.value[s.key] ??= { from: s.hours[0], to: s.hours[1], errors: {} });
function saveHours(s) {
    const h = hoursOf(s);
    router.put(`/admin/connections/${s.key}/hours`, { from: h.from || null, to: h.to || null }, {
        preserveScroll: true,
        onSuccess: () => (h.errors = {}),
        onError: (e) => (h.errors = e),
    });
}
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
</script>

<template>
    <Head title="เชื่อมต่อระบบ" />

    <div>
        <h1 class="text-[26px] font-bold">เชื่อมต่อระบบ</h1>
        <p class="text-[15px] text-muted">ที่อยู่ API และ token / รหัสผ่านของระบบที่แดชบอร์ดดึงสถิติมาแสดง · server เป็นผู้ดึงตามรอบที่ตั้งเฉพาะตอนมีคนเปิดหน้าแรก หน้าเว็บไม่เห็น token · สถิติเดือนที่จบแล้วดึงครั้งเดียวแล้วเก็บไว้</p>
    </div>

    <div class="mt-5 grid gap-4 lg:grid-cols-2">
        <div v-for="s in sources" :key="s.key" class="card flex flex-col p-5">
            <div class="flex items-start gap-3">
                <div class="grid size-10 shrink-0 place-items-center rounded-full bg-gold-100 text-ink"><Icon name="plug" /></div>
                <div class="min-w-0">
                    <h2 class="text-lg font-bold">{{ s.label }}</h2>
                    <p class="text-sm text-muted">ใช้กับ {{ s.note }}</p>
                </div>
            </div>

            <dl class="mt-4 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                <dt class="text-muted">URL</dt>
                <dd class="break-all font-mono">{{ s.url || '—' }}</dd>
                <template v-if="s.basic">
                    <dt class="text-muted">user</dt>
                    <dd class="font-mono">{{ s.user || '—' }}</dd>
                </template>
                <dt class="text-muted">{{ s.basic ? 'รหัสผ่าน' : 'token' }}</dt>
                <dd class="font-mono">{{ s.token_hint || '—' }}</dd>
                <dt class="text-muted">สถานะ</dt>
                <dd>
                    <span v-if="!s.url || !s.token_hint" class="pill bg-red-100 text-red-700">ยังไม่ได้ตั้งค่า</span>
                    <template v-else>
                        <span v-if="s.error" class="pill bg-red-100 text-red-700"><Icon name="error" /> ดึงไม่สำเร็จ</span>
                        <span v-else-if="s.fetched_at" class="pill bg-emerald-100 text-emerald-700"><Icon name="success" /> เชื่อมต่อได้</span>
                        <span v-else class="pill bg-soft text-muted">ยังไม่เคยดึง</span>
                    </template>
                </dd>
                <dt class="text-muted">ดึงอัตโนมัติ</dt>
                <dd>
                    <select :aria-label="`รอบดึงข้อมูล ${s.label}`" class="input !w-auto !py-1 text-sm" :value="s.interval" @change="changeInterval(s, $event)">
                        <option v-for="v in s.intervals" :key="v" :value="v">{{ intervalText(v) }}</option>
                    </select>
                </dd>
                <template v-if="s.hours">
                    <dt class="text-muted">ช่วงเวลาดึง</dt>
                    <dd>
                        <div class="flex flex-wrap items-center gap-2">
                            <input v-model="hoursOf(s).from" type="time" class="input !w-auto !py-1 text-sm" aria-label="เวลาเริ่มดึงอัตโนมัติ">
                            <span>ถึง</span>
                            <input v-model="hoursOf(s).to" type="time" class="input !w-auto !py-1 text-sm" aria-label="เวลาหยุดดึงอัตโนมัติ">
                            <button type="button" class="btn-outline !py-1 text-sm" @click="saveHours(s)">บันทึกเวลา</button>
                        </div>
                        <p class="mt-1 text-xs text-muted">เว้นว่างทั้งสองช่อง = ดึงได้ตลอดเวลา · นอกช่วงนี้แสดงค่าล่าสุดค้างไว้</p>
                        <p v-for="(m, k) in hoursOf(s).errors" :key="k" class="field-error">{{ m }}</p>
                    </dd>
                </template>
                <dt class="text-muted">ดึงสำเร็จล่าสุด</dt>
                <dd>{{ fmtDate(s.fetched_at) }}</dd>
                <template v-if="s.error">
                    <dt class="text-muted">ผิดพลาดล่าสุด</dt>
                    <dd class="text-red-700">{{ fmtDate(s.error.at) }} · {{ s.error.message }}</dd>
                </template>
                <dt class="text-muted">ย้อนหลัง</dt>
                <dd>{{ s.stored || '—' }}</dd>
            </dl>

            <div class="mt-auto flex flex-wrap items-end justify-between gap-2 pt-4">
                <p class="text-xs text-muted"><template v-if="s.updated_at">แก้ไขล่าสุด {{ fmtDate(s.updated_at) }}<template v-if="s.updated_by"> · โดย {{ s.updated_by }}</template></template></p>
                <div class="flex flex-wrap gap-2">
                    <button type="button" class="btn-outline" :disabled="!s.url || !s.token_hint || busy === s.key" title="ดึงเดือนนี้ทันที และล้างสถิติย้อนหลังที่เก็บไว้ (เปิดดูครั้งหน้าจะดึงใหม่)" @click="refresh(s)">
                        <Icon name="refresh" :class="{ 'animate-spin': busy === s.key }" /> ดึงข้อมูลใหม่ตอนนี้
                    </button>
                    <button type="button" class="btn-primary" @click="open(s)"><Icon name="edit" /> แก้ไข</button>
                </div>
            </div>
        </div>
    </div>

    <Modal v-if="editing" ref="modal" :title="`แก้ไข ${editing.label}`" width="max-w-lg" @close="editing = null">
        <form id="conn-form" class="space-y-4" @submit.prevent="submit">
            <div>
                <label for="c-url" class="label">URL ของระบบ <span class="font-normal text-muted">{{ editing.basic ? '(แค่ http://เครื่อง:พอร์ต)' : '(ไม่ต้องใส่ /api)' }}</span></label>
                <input id="c-url" v-model="form.url" type="url" class="input font-mono" :placeholder="editing.example" required>
                <p v-if="form.errors.url" class="field-error">{{ form.errors.url }}</p>
            </div>
            <div v-if="editing.basic">
                <label for="c-user" class="label">user</label>
                <input id="c-user" v-model="form.user" type="text" class="input font-mono" autocomplete="off" required>
                <p v-if="form.errors.user" class="field-error">{{ form.errors.user }}</p>
            </div>
            <div>
                <label for="c-token" class="label">
                    {{ editing.basic ? 'รหัสผ่าน' : 'token' }}
                    <span class="font-normal text-muted">{{ editing.token_hint && !urlChanged() ? `(เว้นว่าง = ใช้${editing.basic ? 'รหัสผ่าน' : ' token'}เดิม ${editing.token_hint})` : '(ต้องใส่)' }}</span>
                </label>
                <input id="c-token" v-model="form.token" type="password" class="input font-mono" autocomplete="off" :required="!editing.token_hint || urlChanged()">
                <p v-if="form.errors.token" class="field-error">{{ form.errors.token }}</p>
            </div>
            <p class="rounded-xl bg-soft px-3 py-2 text-sm text-muted">กดบันทึกแล้วระบบจะลองดึงข้อมูลจริงก่อน ถ้าไม่ผ่านจะไม่บันทึก · เปลี่ยน URL ต้องใส่{{ editing.basic ? 'รหัสผ่าน' : ' token' }}ใหม่ทุกครั้ง</p>
        </form>
        <template #footer="{ close }">
            <button type="button" class="btn-outline" @click="close">ยกเลิก</button>
            <button type="submit" form="conn-form" class="btn-primary" :disabled="form.processing">{{ form.processing ? 'กำลังทดสอบ…' : 'ทดสอบและบันทึก' }}</button>
        </template>
    </Modal>
</template>

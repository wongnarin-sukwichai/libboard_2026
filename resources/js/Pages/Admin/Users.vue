<script setup>
import { computed, ref } from 'vue';
import { Head, router, useForm, usePage } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';
import Modal from '@/Components/Modal.vue';

// ผู้ใช้หลังบ้าน (admin เท่านั้น): Google login เข้าได้เฉพาะอีเมลในรายการนี้
const props = defineProps({
    users: { type: Array, required: true },
    roles: { type: Array, required: true },
});

const page = usePage();
const me = computed(() => page.props.auth.user);
const roleLabel = (v) => props.roles.find((r) => r.value === v)?.label ?? v;

const editing = ref(null); // null = ปิด, {} = เพิ่มใหม่, user = แก้ไข
const modal = ref(null);
const form = useForm({ name: '', email: '', role: 'staff', password: '' });

function open(user = null) {
    form.clearErrors();
    form.defaults({ name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? 'staff', password: '' });
    form.reset();
    editing.value = user ?? {};
}
function submit() {
    const opts = { preserveScroll: true, onSuccess: () => modal.value?.close() };
    if (editing.value?.id) form.put(`/admin/users/${editing.value.id}`, opts);
    else form.post('/admin/users', opts);
}
const toggle = (u) => router.post(`/admin/users/${u.id}/toggle`, {}, { preserveScroll: true });

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
</script>

<template>
    <Head title="ผู้ใช้งาน" />

    <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
            <h1 class="text-[26px] font-bold">ผู้ใช้งาน</h1>
            <p class="text-[15px] text-muted">เข้าสู่ระบบด้วย Google ได้เฉพาะอีเมลที่อยู่ในรายการนี้ · รหัสผ่านไม่บังคับ (ใช้เป็นช่องทางสำรอง)</p>
        </div>
        <button type="button" class="btn-primary" @click="open()"><Icon name="plus" /> เพิ่มผู้ใช้</button>
    </div>

    <div class="card mt-5 overflow-hidden">
        <div class="overflow-x-auto">
            <table class="w-full min-w-[720px] text-left text-[15px]">
                <thead class="bg-bar text-sm text-white">
                    <tr>
                        <th class="px-4 py-3 font-bold">ชื่อ / อีเมล</th>
                        <th class="px-4 py-3 font-bold">สิทธิ์</th>
                        <th class="px-4 py-3 font-bold">รหัสผ่านสำรอง</th>
                        <th class="px-4 py-3 font-bold">เข้าระบบล่าสุด</th>
                        <th class="px-4 py-3 font-bold">สถานะ</th>
                        <th class="px-4 py-3" />
                    </tr>
                </thead>
                <TransitionGroup tag="tbody" name="fade">
                    <tr v-for="u in users" :key="u.id" class="border-t border-line" :class="{ 'opacity-55': !u.is_active }">
                        <td class="px-4 py-3">
                            <div class="font-bold">{{ u.name }} <span v-if="u.id === me.id" class="pill ml-1 bg-soft text-muted">คุณ</span></div>
                            <div class="text-sm text-muted">{{ u.email }}</div>
                        </td>
                        <td class="px-4 py-3">
                            <span class="pill" :class="u.role === 'admin' ? 'bg-gold-500 text-black' : 'bg-soft text-ink'">{{ roleLabel(u.role) }}</span>
                        </td>
                        <td class="px-4 py-3 text-sm text-muted">{{ u.has_password ? 'มี' : 'ไม่มี (Google เท่านั้น)' }}</td>
                        <td class="px-4 py-3 text-sm text-muted">{{ fmtDate(u.last_login_at) }}</td>
                        <td class="px-4 py-3">
                            <span class="pill" :class="u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'">{{ u.is_active ? 'ใช้งาน' : 'ระงับ' }}</span>
                        </td>
                        <td class="whitespace-nowrap px-4 py-3 text-right">
                            <button type="button" class="btn-ghost h-9 px-2.5" aria-label="แก้ไข" title="แก้ไข" @click="open(u)"><Icon name="edit" /></button>
                            <button
                                v-if="u.id !== me.id"
                                type="button"
                                class="btn-ghost h-9 px-2.5"
                                :aria-label="u.is_active ? 'ระงับ' : 'เปิดใช้งาน'"
                                :title="u.is_active ? 'ระงับ' : 'เปิดใช้งาน'"
                                @click="toggle(u)"
                            >
                                <Icon :name="u.is_active ? 'user-off' : 'user-on'" />
                            </button>
                        </td>
                    </tr>
                </TransitionGroup>
            </table>
        </div>
    </div>

    <Modal v-if="editing" ref="modal" :title="editing.id ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'" width="max-w-lg" @close="editing = null">
        <form id="user-form" class="space-y-4" @submit.prevent="submit">
            <div>
                <label for="u-name" class="label">ชื่อ</label>
                <input id="u-name" v-model="form.name" class="input" required>
                <p v-if="form.errors.name" class="field-error">{{ form.errors.name }}</p>
            </div>
            <div>
                <label for="u-email" class="label">อีเมล (บัญชี Google)</label>
                <input id="u-email" v-model="form.email" type="email" class="input" placeholder="name@msu.ac.th" required>
                <p v-if="form.errors.email" class="field-error">{{ form.errors.email }}</p>
            </div>
            <div>
                <span class="label">สิทธิ์</span>
                <div class="grid grid-cols-2 gap-2">
                    <label
                        v-for="r in roles"
                        :key="r.value"
                        class="flex items-center gap-2 rounded-xl border px-3 py-2.5 transition"
                        :class="form.role === r.value ? 'border-gold-500 bg-gold-100' : 'border-line-strong'"
                    >
                        <input v-model="form.role" type="radio" :value="r.value" class="accent-black">
                        {{ r.label }}
                    </label>
                </div>
                <p v-if="form.errors.role" class="field-error">{{ form.errors.role }}</p>
            </div>
            <div>
                <label for="u-pass" class="label">รหัสผ่านสำรอง <span class="font-normal text-muted">(ไม่บังคับ{{ editing.id ? ' · เว้นว่าง = ไม่เปลี่ยน' : '' }})</span></label>
                <input id="u-pass" v-model="form.password" type="password" class="input" autocomplete="new-password">
                <p v-if="form.errors.password" class="field-error">{{ form.errors.password }}</p>
            </div>
        </form>
        <template #footer="{ close }">
            <button type="button" class="btn-outline" @click="close">ยกเลิก</button>
            <button type="submit" form="user-form" class="btn-primary" :disabled="form.processing">บันทึก</button>
        </template>
    </Modal>
</template>

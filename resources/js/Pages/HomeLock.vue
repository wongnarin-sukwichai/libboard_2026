<script setup>
import { onMounted } from 'vue';
import { Head, router } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';
import PinPad from '@/Components/PinPad.vue';

// หน้าใส่ PIN ก่อนเข้าหน้าแรก (นโยบายไม่เผยแพร่แดชบอร์ดสาธารณะ 2026-12-23)
// server ส่งหน้านี้แทน Home เมื่อยังไม่ได้ใส่ PIN และไม่ได้ล็อกอิน — ไม่มีข้อมูลแดชบอร์ดติดมา
// PIN ถูก (POST /home/pin แบบ JSON ได้คุกกี้) → loading "กำลังเปิดแดชบอร์ด…" ค้างไว้จนหน้า Home ขึ้นแทน
// ล็อกอิน admin/staff ไม่ต้องใส่ PIN (ปุ่ม "เข้าสู่ระบบ" บนแถบหัว)
defineProps({ openLogin: { type: Boolean, default: false } }); // ใช้โดย PublicLayout (/login)

// โหลดโค้ดหน้าแดชบอร์ด (three.js) ไว้ก่อนระหว่างที่ใส่ PIN → ใส่ถูกแล้วเปิดเร็วขึ้น (โค้ดไม่มีข้อมูล ข้อมูลมากับ server หลังผ่าน PIN)
onMounted(() => setTimeout(() => import('./Home.vue').catch(() => {}), 300));

// โหมด kiosk (#kiosk): ใส่ส่วนท้าย URL กลับหลังเข้าหน้าแรก (Home ฟัง hashchange อยู่แล้ว)
const hash = window.location.hash;
function restoreHash() {
    if (!hash || window.location.hash === hash) return;
    history.replaceState(history.state, '', window.location.pathname + window.location.search + hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
}
const open = () => router.visit('/', { replace: true, onSuccess: restoreHash });
</script>

<template>
    <Head title="ใส่ PIN" />

    <section class="lock-page grid min-h-[calc(100vh-70px)] place-items-center px-4 py-10">
        <div class="w-full max-w-xs rounded-2xl bg-white p-6 text-ink shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-black/5">
            <div class="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-gold-500 text-black"><Icon name="lock" :size="20" /></div>
            <h1 class="text-center text-xl font-bold">ใส่ PIN เพื่อเข้าชมแดชบอร์ด</h1>
            <p class="mb-5 mt-1 text-center text-sm text-muted">ข้อมูลสำหรับบุคลากร สำนักวิทยบริการ</p>

            <PinPad action="/home/pin" json done-text="กำลังเปิดแดชบอร์ด…" @success="open" />

            <p class="mt-5 text-center text-xs leading-relaxed text-muted">เจ้าหน้าที่ที่มีบัญชี กด “เข้าสู่ระบบ” มุมขวาบน<br>ได้โดยไม่ต้องใส่ PIN</p>
        </div>
    </section>
</template>

<style scoped>
.lock-page {
    background:
        radial-gradient(700px 420px at 50% 0%, rgba(255, 196, 12, 0.18), rgba(255, 196, 12, 0) 70%),
        #111110;
}
</style>

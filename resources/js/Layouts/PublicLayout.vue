<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Link, router, usePage } from '@inertiajs/vue3';
import FlashToast from '@/Components/FlashToast.vue';
import Icon from '@/Components/Icon.vue';
import LoginModal from '@/Components/LoginModal.vue';
import { stripBase, url } from '@/utils/url';

// หน้าสาธารณะ: แถบหัวดำ เส้นใต้เหลือง (ตามต้นแบบ) · โลโก้ · นาฬิกา · ปุ่มของหน้า (#header-tools) · เข้าสู่ระบบมุมขวาบน (modal)
// หน้าใส่ปุ่มของตัวเองบนแถบหัวด้วย <Teleport defer to="#header-tools">
const page = usePage();
const user = computed(() => page.props.auth.user);

// /login = หน้าแรก + เปิด modal ไว้ (server ส่ง openLogin มา)
const loginOpen = ref(false);
watch(() => page.props.openLogin, (open) => open && !user.value && (loginOpen.value = true), { immediate: true });
const closeLogin = () => {
    loginOpen.value = false;
    // ปิดแล้วถ้ายังอยู่ที่ /login ให้ URL กลับเป็นหน้าแรก (กดรีเฟรชจะได้ไม่เด้ง modal อีก)
    if (stripBase(window.location.pathname) === '/login') router.get('/', {}, { replace: true, preserveScroll: true, preserveState: true });
};

// นาฬิกาบนแถบหัว
const now = ref(new Date());
let clockTimer;
onMounted(() => (clockTimer = setInterval(() => (now.value = new Date()), 15000)));
onBeforeUnmount(() => clearInterval(clockTimer));
const clock = computed(() =>
    now.value.toLocaleString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
);
</script>

<template>
    <div class="flex min-h-screen flex-col">
        <header
            class="site-top flex flex-wrap items-center gap-x-5 gap-y-2.5 border-b-[3px] border-gold-500 bg-bar py-2.5 text-white"
            style="padding-inline: max(2vw, 14px)"
        >
            <Link href="/" class="mr-auto flex items-center gap-3">
                <img :src="url('/img/logos/library.png')" alt="MSU Library" class="block h-11 w-auto">
                <span class="h-[34px] w-px bg-white/25" />
                <div>
                    <b class="block text-[17px] leading-tight">แดชบอร์ดสถิติการใช้บริการ</b>
                    <small class="text-[13px] text-[#c9c2b2]">{{ page.props.app.org }}</small>
                </div>
            </Link>

            <div class="live flex items-center gap-2 whitespace-nowrap text-[13px] text-[#c9c2b2]">
                <i class="size-2 rounded-full bg-ok shadow-[0_0_0_4px_rgba(70,201,139,0.18)]" />
                <span>{{ clock }}</span>
            </div>

            <!-- ปุ่มของหน้า (เช่น การ์ดสีเข้ม / Kiosk ของหน้าแรก) -->
            <div id="header-tools" class="flex flex-wrap items-center gap-2" />

            <div class="login-btn flex flex-wrap items-center gap-2">
                <!-- [DEV ONLY] ทางลัดทดสอบ (แสดงเฉพาะ APP_ENV=local) — ลบออกก่อนขึ้น host -->
                <div v-if="page.props.app.dev_login && !user" class="flex items-center gap-1.5 rounded-xl border border-dashed border-gold-500/70 px-2 py-1">
                    <span class="px-1 text-xs text-gold-500">ทดสอบ</span>
                    <a :href="url('/dev/login/admin')" class="btn h-8 bg-gold-500 px-3 text-sm text-black">admin</a>
                    <a :href="url('/dev/login/staff')" class="btn h-8 bg-gold-500 px-3 text-sm text-black">staff</a>
                </div>

                <Link v-if="user" href="/admin" class="kbtn">
                    <Icon name="gauge" /> หลังบ้าน
                </Link>
                <button v-else type="button" class="kbtn" @click="loginOpen = true">
                    <Icon name="log-in" /> เข้าสู่ระบบ
                </button>
            </div>
        </header>

        <div data-page-content class="flex-1">
            <slot />
        </div>

        <LoginModal v-if="loginOpen && !user" @close="closeLogin" />
        <FlashToast />
    </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { Link, router, usePage } from '@inertiajs/vue3';
import FlashToast from '@/Components/FlashToast.vue';
import Icon from '@/Components/Icon.vue';
import { stripBase, url } from '@/utils/url';

// layout หลังบ้าน: แถบหัวดำเส้นเหลือง (เหมือนหน้าแรก) + sidebar ขาว เมนูที่เลือกพื้นเหลืองตัวดำ
// เมนูมาจาก config/menu.php (กรองตาม role แล้วใน HandleInertiaRequests)
const page = usePage();
const user = computed(() => page.props.auth.user);
const menu = computed(() => page.props.auth.menu);
const drawer = ref(false);

const currentPath = computed(() => stripBase(page.url.split('?')[0]));
const isActive = (href) => (href === '/admin' || href === '/' ? currentPath.value === href : currentPath.value === href || currentPath.value.startsWith(`${href}/`));

watch(() => page.url, () => (drawer.value = false));

const initials = computed(() => (user.value?.name ?? '?').slice(0, 2));
const logout = () => router.post('/logout');
</script>

<template>
    <div class="flex min-h-screen flex-col">
        <header class="sticky top-0 z-30 flex items-center gap-3 border-b-[3px] border-gold-500 bg-bar px-4 py-2.5 text-white sm:px-6">
            <button type="button" class="btn h-10 px-3 text-white hover:bg-white/10 lg:hidden" aria-label="เปิดเมนู" @click="drawer = true">
                <Icon name="menu" :size="18" />
            </button>
            <Link href="/admin" class="mr-auto flex items-center gap-3">
                <img :src="url('/img/logos/library.png')" alt="MSU Library" class="block h-10 w-auto">
                <span class="hidden h-8 w-px bg-white/25 sm:block" />
                <div class="hidden sm:block">
                    <b class="block text-base leading-tight">แดชบอร์ดสถิติการใช้บริการ</b>
                    <small class="text-[13px] text-[#c9c2b2]">ระบบหลังบ้าน</small>
                </div>
            </Link>
            <div class="flex items-center gap-2.5">
                <img v-if="user.avatar" :src="user.avatar" alt="" class="size-9 rounded-full object-cover" referrerpolicy="no-referrer">
                <div v-else class="grid size-9 place-items-center rounded-full bg-gold-500 text-sm font-bold text-black">{{ initials }}</div>
                <div class="hidden text-[13px] leading-snug sm:block">
                    <div class="font-bold">{{ user.name }}</div>
                    <div class="text-[#c9c2b2]">{{ user.role_label }}</div>
                </div>
                <button type="button" class="btn h-10 px-3 text-white hover:bg-white/10" aria-label="ออกจากระบบ" title="ออกจากระบบ" @click="logout">
                    <Icon name="log-out" :size="18" />
                </button>
            </div>
        </header>

        <div class="flex flex-1">
            <Transition name="fade">
                <div v-if="drawer" class="fixed inset-0 z-40 bg-black/40 lg:hidden" @click="drawer = false" />
            </Transition>

            <nav
                aria-label="เมนูหลัก"
                class="fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col gap-1 overflow-y-auto border-r border-line bg-white px-3 py-5 transition-transform duration-200 lg:sticky lg:top-[63px] lg:z-auto lg:h-[calc(100vh-63px)] lg:translate-x-0"
                :class="drawer ? 'translate-x-0' : '-translate-x-full'"
            >
                <div v-for="(m, mi) in menu" :key="m.module ?? mi" class="flex flex-col gap-1" :class="{ 'mt-4': mi > 0 }">
                    <div v-if="m.module" class="px-3 pb-1 text-xs font-bold tracking-wide text-muted">{{ m.module }}</div>
                    <Link
                        v-for="item in m.items"
                        :key="item.href"
                        :href="item.href"
                        class="flex items-center gap-3 rounded-[10px] px-3 py-[10px] text-[15px] transition"
                        :class="isActive(item.href) ? 'bg-gold-500 font-bold text-black shadow-gold' : 'text-ink hover:bg-soft'"
                    >
                        <span class="w-5 text-center"><Icon :name="item.icon" /></span>
                        {{ item.label }}
                    </Link>
                </div>
            </nav>

            <main data-page-content class="min-w-0 flex-1 px-4 py-6 sm:px-7 lg:px-8">
                <slot />
            </main>
        </div>

        <FlashToast />
    </div>
</template>

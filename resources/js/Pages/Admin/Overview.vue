<script setup>
import { computed } from 'vue';
import { Head, Link, usePage } from '@inertiajs/vue3';
import Icon from '@/Components/Icon.vue';

// หน้าแรกหลังบ้าน (admin + staff) — รายละเอียดระบบหลังบ้านรอคุยกับผู้ใช้
const page = usePage();
const user = computed(() => page.props.auth.user);
</script>

<template>
    <Head title="ภาพรวม" />

    <div class="rounded-2xl bg-bar px-6 py-5 text-white shadow-card">
        <p class="text-sm text-[#c9c2b2]">ยินดีต้อนรับ</p>
        <h1 class="text-[26px] font-bold">{{ user.name }}</h1>
        <p class="mt-1 text-sm text-gold-500">{{ user.role_label }}</p>
    </div>

    <div class="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Link href="/" class="card group flex items-start gap-4 p-5 transition hover:border-gold-500">
            <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-800"><Icon name="building" :size="20" /></span>
            <div>
                <h2 class="font-bold">ดูหน้าแดชบอร์ด</h2>
                <p class="text-sm text-muted">หน้าแรกสาธารณะ โมเดลอาคาร 3D</p>
            </div>
        </Link>
        <Link v-if="user.role === 'admin'" href="/admin/users" class="card group flex items-start gap-4 p-5 transition hover:border-gold-500">
            <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-800"><Icon name="users" :size="20" /></span>
            <div>
                <h2 class="font-bold">ผู้ใช้งาน</h2>
                <p class="text-sm text-muted">เพิ่มอีเมลที่เข้าระบบได้ กำหนดสิทธิ์ admin / staff</p>
            </div>
        </Link>
        <div class="card flex items-start gap-4 border-dashed p-5">
            <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-muted"><Icon name="tools" :size="20" /></span>
            <div>
                <h2 class="font-bold">ระบบหลังบ้าน</h2>
                <p class="text-sm text-muted">กำลังออกแบบ — เมนูจัดการข้อมูลแดชบอร์ดจะเพิ่มที่นี่</p>
            </div>
        </div>
    </div>
</template>

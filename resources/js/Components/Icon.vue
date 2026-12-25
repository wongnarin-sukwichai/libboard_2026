<script setup>
import { computed } from 'vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import {
    faArrowRightFromBracket,
    faArrowRightToBracket,
    faArrowsRotate,
    faBars,
    faBuilding,
    faCalendarDays,
    faChartColumn,
    faChevronRight,
    faCircleCheck,
    faCircleExclamation,
    faCircleInfo,
    faCopy,
    faDownload,
    faCube,
    faDeleteLeft,
    faDiagramProject,
    faLock,
    faDisplay,
    faEye,
    faEyeSlash,
    faKey,
    faGauge,
    faGraduationCap,
    faHouse,
    faIdBadge,
    faMoon,
    faPause,
    faPen,
    faPlay,
    faPlug,
    faPlus,
    faPodcast,
    faRotate,
    faScrewdriverWrench,
    faUserCheck,
    faUserSlash,
    faUsers,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';

/**
 * ไอคอน Font Awesome (Free) ผ่านชื่อสั้น — เพิ่มไอคอนใหม่: import จาก free-solid/regular/brands แล้วใส่ใน map
 * ใช้: <Icon name="users" /> · ขนาดตามตัวอักษร (font-size) หรือระบุ :size="18" (px)
 */
const map = {
    'log-in': faArrowRightToBracket,
    'log-out': faArrowRightFromBracket,
    refresh: faArrowsRotate,
    menu: faBars,
    building: faBuilding,
    calendar: faCalendarDays,
    chart: faChartColumn,
    chevron: faChevronRight,
    course: faGraduationCap,
    podcast: faPodcast,
    success: faCircleCheck,
    error: faCircleExclamation,
    info: faCircleInfo,
    copy: faCopy,
    download: faDownload,
    cube: faCube,
    backspace: faDeleteLeft,
    lock: faLock,
    key: faKey,
    eye: faEye,
    'eye-off': faEyeSlash,
    kiosk: faDisplay,
    gauge: faGauge,
    home: faHouse,
    plan: faDiagramProject,
    personnel: faIdBadge,
    moon: faMoon,
    pause: faPause,
    edit: faPen,
    play: faPlay,
    plug: faPlug,
    plus: faPlus,
    reset: faRotate,
    tools: faScrewdriverWrench,
    'user-on': faUserCheck,
    'user-off': faUserSlash,
    users: faUsers,
    x: faXmark,
};

const props = defineProps({
    name: { type: String, required: true },
    size: { type: Number, default: null },
});

const icon = computed(() => map[props.name] ?? faCircleInfo);
</script>

<template>
    <FontAwesomeIcon :icon="icon" :style="size ? { fontSize: `${size}px` } : null" aria-hidden="true" />
</template>

<script setup>
import { computed, ref } from 'vue';
import { useInView } from '@/composables/useInView';
import { useTweened } from '@/composables/useTween';

// ตัวเลขนับขึ้นเมื่อเลื่อนมาเห็น และไหลไปค่าใหม่เมื่อข้อมูลเปลี่ยน
// value = ตัวเลข หรือข้อความที่ขึ้นต้นด้วยตัวเลข ("1,284", "27/40", "340 บาท" → ขยับเฉพาะเลขตัวแรก) · เวลา ("13:00") และข้อความอื่นแสดงตามเดิม
// ใช้ <bdi> ไม่ใช่ <span> เพราะ CSS ต้นแบบจัดรูป span ในการ์ด · โปรแกรมอ่านหน้าจอได้ค่าสุดท้ายค่าเดียว (aria-label)
const props = defineProps({
    value: { type: [Number, String], required: true },
    decimals: { type: Number, default: 0 },
});

const parts = computed(() => {
    if (typeof props.value === 'number') return { n: props.value, d: props.decimals, rest: '' };
    const m = props.value.match(/^(\d[\d,]*(?:\.\d+)?)(?![\d:])(.*)$/s);
    return m ? { n: Number(m[1].replace(/,/g, '')), d: m[1].split('.')[1]?.length ?? 0, rest: m[2] } : null;
});
const el = ref(null);
const shown = useTweened(() => parts.value?.n ?? 0, 900, useInView(el));
const text = (n, d) => n.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: d });
const full = computed(() => (parts.value ? text(parts.value.n, parts.value.d) + parts.value.rest : props.value));
</script>

<template>
    <bdi ref="el" role="img" :aria-label="String(full)" class="tabular-nums">{{ parts ? text(shown, parts.d) + parts.rest : value }}</bdi>
</template>

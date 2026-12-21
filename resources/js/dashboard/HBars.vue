<script setup>
import { computed } from 'vue';
import AnimatedNumber from '@/Components/AnimatedNumber.vue';

// แท่งแนวนอน [ชื่อ, ค่า, ชื่อเต็ม?] · two = 2 คอลัมน์ ไล่ลงทีละคอลัมน์ (รายการเยอะ เช่น NAP 12 ห้อง) ชื่อสั้นและไม่แสดงหน่วย
const props = defineProps({
    rows: { type: Array, required: true },
    unit: { type: String, default: '' },
    two: { type: Boolean, default: false },
});
const max = computed(() => Math.max(...props.rows.map((r) => r[1]), 1));
</script>

<template>
    <div class="hb" :class="{ two }" :style="two ? { gridTemplateRows: `repeat(${Math.ceil(rows.length / 2)}, auto)` } : null">
        <div v-for="r in rows" :key="r[0]" :title="`${r[2] ?? r[0]}: ${r[1]} ${unit}`">
            <span>{{ r[0] }}</span><i><em :style="{ width: (r[1] / max) * 100 + '%' }" /></i><span><AnimatedNumber :value="r[1]" />{{ two ? '' : ` ${unit}` }}</span>
        </div>
    </div>
</template>

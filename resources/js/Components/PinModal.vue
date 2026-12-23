<script setup>
import { ref } from 'vue';
import Modal from '@/Components/Modal.vue';
import Icon from '@/Components/Icon.vue';
import PinPad from '@/Components/PinPad.vue';

// หน้าต่าง PIN ของจุดที่ล็อก (หมุด 2C สำนักงานเลขานุการ) · แป้นตัวเลขอยู่ใน PinPad
// ถูก = server ส่ง flash success แล้วปิด + emit success (Home เปิดแผง)
defineProps({
    title: { type: String, default: 'ใส่ PIN' },
    sub: { type: String, default: '' },
    action: { type: String, default: '/secretary/pin' },
});
const emit = defineEmits(['close', 'success']);
const modal = ref(null);

function ok() {
    emit('success');
    modal.value?.close();
}
</script>

<template>
    <Modal ref="modal" :title="title" width="max-w-xs" @close="emit('close')">
        <p v-if="sub" class="-mt-1 mb-4 flex items-center justify-center gap-2 text-sm text-muted"><Icon name="lock" /> {{ sub }}</p>
        <PinPad :action="action" @success="ok" />
    </Modal>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Icon from '@/Components/Icon.vue';

/**
 * หน้าต่าง modal แบบ fade (พื้นหลังจาง + กล่องเลื่อนขึ้นเล็กน้อย)
 * ใช้: <Modal v-if="open" title="..." @close="open = false"> ... <template #footer>...</template></Modal>
 * ปิดได้ด้วย Esc, คลิกพื้นหลัง, ปุ่ม ✕ — ตัว modal เล่น fade ออกก่อนแล้วจึง emit('close')
 */
const props = defineProps({
    title: { type: String, required: true },
    width: { type: String, default: 'max-w-2xl' },
});
const emit = defineEmits(['close']);

const shown = ref(false);
const close = () => (shown.value = false);
const onKey = (e) => e.key === 'Escape' && close();
onMounted(() => {
    shown.value = true;
    window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

defineExpose({ close });
</script>

<template>
    <Teleport to="body">
        <Transition name="modal" appear @after-leave="emit('close')">
            <div
                v-if="shown"
                class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/45 p-4 sm:p-8"
                @mousedown.self="close"
            >
                <div class="modal-box card w-full p-0 text-ink" :class="props.width" role="dialog" aria-modal="true" :aria-label="title">
                    <div class="flex items-center justify-between border-b border-line px-5 py-4">
                        <h2 class="text-lg font-bold">{{ title }}</h2>
                        <button type="button" class="btn-ghost h-9 px-2.5" aria-label="ปิด" @click="close">
                            <Icon name="x" :size="18" />
                        </button>
                    </div>
                    <div class="p-5">
                        <slot :close="close" />
                    </div>
                    <div v-if="$slots.footer" class="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">
                        <slot name="footer" :close="close" />
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

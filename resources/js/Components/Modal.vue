<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Icon from '@/Components/Icon.vue';
import { exportState } from '@/composables/exportState';

/**
 * หน้าต่าง modal แบบ fade (พื้นหลังจาง + กล่องเลื่อนขึ้นเล็กน้อย)
 * ใช้: <Modal v-if="open" title="..." @close="open = false"> ... <template #footer>...</template></Modal>
 * ปิดได้ด้วย Esc, คลิกพื้นหลัง, ปุ่ม ✕ — ตัว modal เล่น fade ออกก่อนแล้วจึง emit('close')
 * exportable = มีปุ่ม "คัดลอกรูป / บันทึกรูป" ที่หัว (ส่งออกทั้งหน้าต่างเป็น PNG พื้นขาว ดู useExportImage.js)
 */
const props = defineProps({
    title: { type: String, required: true },
    width: { type: String, default: 'max-w-2xl' },
    exportable: { type: Boolean, default: false },
});
const box = ref(null);
// โหลดไลบรารีสร้างรูปเมื่อกดปุ่มครั้งแรก (ไม่ให้ทุกหน้าหนักขึ้น)
const exportImage = async (how) => (await import('@/composables/useExportImage')).exportImage(box.value, props.title, how);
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
                <div ref="box" class="modal-box card w-full p-0 text-ink" :class="props.width" role="dialog" aria-modal="true" :aria-label="title">
                    <div class="flex items-center justify-between border-b border-line px-5 py-4">
                        <h2 class="text-lg font-bold">{{ title }}</h2>
                        <div class="flex items-center gap-1">
                            <template v-if="exportable">
                                <button type="button" class="modal-export no-export btn-ghost h-9 gap-1.5 px-2.5 text-sm" :disabled="exportState.busy" title="คัดลอกรูปไปวางใน Word (Ctrl+V)" @click="exportImage('copy')"><Icon name="copy" :size="15" /> คัดลอกรูป</button>
                                <button type="button" class="modal-export no-export btn-ghost h-9 gap-1.5 px-2.5 text-sm" :disabled="exportState.busy" title="บันทึกเป็นไฟล์ PNG" @click="exportImage('save')"><Icon name="download" :size="15" /> บันทึกรูป</button>
                            </template>
                            <button type="button" class="no-export btn-ghost h-9 px-2.5" aria-label="ปิด" @click="close">
                                <Icon name="x" :size="18" />
                            </button>
                        </div>
                    </div>
                    <div class="p-5">
                        <slot :close="close" />
                    </div>
                    <p v-if="exportable" class="export-only border-t border-line px-5 py-2 text-xs text-muted">{{ exportState.stamp }}</p>
                    <div v-if="$slots.footer" class="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">
                        <slot name="footer" :close="close" />
                    </div>
                </div>
            </div>
        </Transition>
        <!-- บังจอระหว่างสร้างรูป (หน้าต่างสลับเป็นพื้นขาวชั่วคราว) — ไม่อยู่ในรูป เพราะอยู่นอก .modal-box -->
        <div v-if="exportable && exportState.busy" class="fixed inset-0 z-[60] grid place-items-center bg-black/55 text-lg font-bold text-white" aria-live="polite">กำลังสร้างรูป…</div>
    </Teleport>
</template>

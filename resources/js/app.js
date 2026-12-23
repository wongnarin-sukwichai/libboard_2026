import '@fortawesome/fontawesome-svg-core/styles.css';
import { config as faConfig } from '@fortawesome/fontawesome-svg-core';
import { createApp, h } from 'vue';
import { createInertiaApp, http, router } from '@inertiajs/vue3';
import AppLayout from '@/Layouts/AppLayout.vue';
import PublicLayout from '@/Layouts/PublicLayout.vue';
import { url, urlAbsolute } from '@/utils/url';

// CSS ของ Font Awesome import เองด้านบน (ไม่ให้ inject <style> ตอนรัน)
faConfig.autoAddCss = false;

// ติดตั้งใต้ sub-path: เติม prefix ให้ทุกการเรียกของ Inertia และ fetch() ที่ใช้ path ขึ้นต้นด้วย "/"
http.onRequest((config) => ({ ...config, url: urlAbsolute(config.url) }));
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init) => nativeFetch(typeof input === 'string' ? url(input) : input, init);

const pages = import.meta.glob('./Pages/**/*.vue');

// หน้าสาธารณะใช้ PublicLayout (แถบหัวดำ + ปุ่มเข้าสู่ระบบ) ที่เหลือ (หลังบ้าน) ใช้ AppLayout (sidebar)
const publicPages = ['Home', 'HomeLock'];

createInertiaApp({
    title: (title) => (title ? `${title} · แดชบอร์ดสำนักวิทยบริการ` : 'แดชบอร์ดสำนักวิทยบริการ'),
    resolve: async (name) => {
        const loader = pages[`./Pages/${name}.vue`];
        if (!loader) throw new Error(`ไม่พบหน้า: ${name}`);
        const page = await loader(); // แยกไฟล์ต่อหน้า: three.js โหลดเฉพาะหน้าแรก
        page.default.layout ??= publicPages.includes(name) ? PublicLayout : AppLayout;
        return page;
    },
    setup({ el, App, props, plugin }) {
        const app = createApp({ render: () => h(App, props) });
        app.config.globalProperties.$url = url;
        app.use(plugin).mount(el);
    },
    progress: { color: '#ffc40c' },
});

// เปลี่ยนหน้าแบบ fade (เฉพาะเมื่อ component เปลี่ยน — เปลี่ยนตัวกรองในหน้าเดิมไม่ fade จะได้ไม่กะพริบ)
let lastComponent = null;
router.on('navigate', (event) => {
    const component = event.detail.page.component;
    const changed = lastComponent !== null && component !== lastComponent;
    lastComponent = component;
    if (!changed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelector('[data-page-content]')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
});

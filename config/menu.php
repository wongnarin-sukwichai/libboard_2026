<?php

/*
 * เมนูหลังบ้าน (sidebar) จัดเป็นโมดูล
 * 'admin_only' => true ใช้ได้ทั้งระดับโมดูลและเมนู · icon = ชื่อใน resources/js/Components/Icon.vue
 */
return [
    [
        'module' => 'หน้าหลัก',
        'items' => [
            ['label' => 'ภาพรวม', 'href' => '/admin', 'icon' => 'gauge'],
            ['label' => 'ดูหน้าแดชบอร์ด', 'href' => '/', 'icon' => 'building'],
        ],
    ],
    [
        'module' => 'ระบบ',
        'admin_only' => true,
        'items' => [
            ['label' => 'ผู้ใช้งาน', 'href' => '/admin/users', 'icon' => 'users'],
            ['label' => 'ตั้งค่า PIN', 'href' => '/admin/pins', 'icon' => 'key'],
            ['label' => 'เชื่อมต่อระบบ', 'href' => '/admin/connections', 'icon' => 'plug'],
        ],
    ],
];

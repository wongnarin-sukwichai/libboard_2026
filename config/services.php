<?php

return [

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Google OAuth (Socialite) · callback: {APP_URL}/auth/google/callback
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI', '/auth/google/callback'),
        // จำกัดโดเมนอีเมล (เว้นว่าง = ไม่จำกัด แต่ยังต้องเป็นอีเมลที่ admin เพิ่มไว้)
        'allowed_domain' => env('GOOGLE_ALLOWED_DOMAIN'),
    ],

    // รหัสผ่านสำรองใน modal login (บนเครื่องพัฒนาเปิดเสมอ)
    'password_login' => (bool) env('LOGIN_PASSWORD', true),

    // PIN ของหมุด 2C สำนักงานเลขานุการ บนหน้าแรก (ตัวเลข 4 หลัก · เว้นว่าง = ปิดการเข้า)
    'secretary_pin' => (string) env('SECRETARY_PIN', ''),

];

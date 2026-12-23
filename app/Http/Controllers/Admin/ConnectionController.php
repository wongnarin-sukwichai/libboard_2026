<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SourceMonth;
use App\Models\SourceSnapshot;
use App\Support\SourceError;
use App\Support\Sources;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * เชื่อมต่อระบบ (admin เท่านั้น · ผู้ใช้ตกลง 2026-12-23): URL + token ของระบบที่ดึงสถิติ (App\Support\Sources)
 * - token เก็บเข้ารหัส แสดงแค่ 4 ตัวท้าย ดูเต็มไม่ได้ ตั้งใหม่ได้
 * - บันทึก = ทดสอบเรียกจริงก่อน ไม่ผ่านไม่บันทึก · เปลี่ยน URL ต้องใส่ token ใหม่ (กัน token ถูกส่งไปเครื่องอื่น)
 * - รอบดึงอัตโนมัติแยกระบบ (1–60 นาที หรือ 0 = ดึงเมื่อกดปุ่มเท่านั้น) · ยังไม่เลือก = 10 นาที · ไม่ใช้ .env
 * - ปุ่ม "ดึงข้อมูลใหม่ตอนนี้" ดึงเดือนนี้ทันที + ล้างสถิติย้อนหลังที่เก็บไว้ (เปิดดูครั้งหน้าดึงใหม่)
 */
class ConnectionController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Connections', [
            'sources' => collect(Sources::LIST)->map(function (array $s, string $key) {
                $token = Sources::token($key);
                $setting = Sources::setting($key);

                return [
                    'key' => $key,
                    'label' => $s['label'],
                    'note' => $s['note'],
                    'example' => $s['example'],
                    'url' => Sources::url($key),
                    'token_hint' => $token ? '••••'.mb_substr($token, -4) : null,
                    'fetched_at' => Sources::snapshot($key)?->fetched_at?->toIso8601String(),
                    'error' => Sources::lastError($key),
                    'interval' => Sources::interval($key),
                    'months_stored' => SourceMonth::where('source', $key)->count(),
                    'updated_at' => $setting?->updated_at?->toIso8601String(),
                    'updated_by' => $setting?->editor?->name,
                ];
            })->values(),
            'intervals' => Sources::INTERVALS,
        ]);
    }

    public function update(Request $request, string $key): RedirectResponse
    {
        $data = $request->validate([
            'url' => ['required', 'string', 'max:300', 'url:http,https'],
            'token' => ['nullable', 'string', 'max:500'],
        ], ['url.url' => 'URL ต้องขึ้นต้นด้วย http:// หรือ https://'], ['url' => 'URL', 'token' => 'token']);

        $url = rtrim($data['url'], '/');
        $current = Sources::url($key);
        $token = filled($data['token']) ? trim($data['token']) : null;
        if (! $token && $current && $url !== rtrim($current, '/')) {
            throw ValidationException::withMessages(['token' => 'เปลี่ยน URL แล้วต้องใส่ token ใหม่ด้วย']);
        }
        $token ??= Sources::token($key);
        if (! $token) {
            throw ValidationException::withMessages(['token' => 'กรุณาใส่ token']);
        }

        try {
            $payload = Sources::LIST[$key]['class']::fetch(null, $url, $token);
        } catch (SourceError $e) {
            throw ValidationException::withMessages(['url' => 'ทดสอบการเชื่อมต่อไม่ผ่าน: '.$e->getMessage().' · ยังไม่ได้บันทึก']);
        }

        if ($current && $url !== rtrim($current, '/')) {
            Sources::forgetHistory($key); // ระบบใหม่ ข้อมูลย้อนหลังที่เก็บไว้อาจไม่ใช่ของระบบนี้
        }
        Sources::save($key, $url, $token, $request->user());
        SourceSnapshot::updateOrCreate(['source' => $key], ['payload' => $payload, 'fetched_at' => now()]);
        Cache::forget("source:$key:error");

        return back()->with('success', 'ทดสอบผ่านและบันทึกแล้ว · หน้าแรกแสดงข้อมูลล่าสุดแล้ว');
    }

    public function refresh(string $key): RedirectResponse
    {
        $error = Sources::refresh($key, force: true);
        if (! $error) {
            Sources::forgetHistory($key);
        }

        return $error
            ? back()->with('error', 'ดึงข้อมูลไม่สำเร็จ: '.$error)
            : back()->with('success', 'ดึงข้อมูลล่าสุดแล้ว');
    }

    public function interval(Request $request, string $key): RedirectResponse
    {
        $data = $request->validate(['minutes' => ['required', 'integer', 'in:'.implode(',', Sources::INTERVALS)]]);
        Sources::setInterval($key, (int) $data['minutes'], $request->user());

        return back()->with('success', $data['minutes'] == 0
            ? 'ตั้งเป็นดึงเมื่อกดปุ่มเท่านั้นแล้ว'
            : "ตั้งให้ดึงข้อมูลทุก {$data['minutes']} นาทีแล้ว");
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SourceMonth;
use App\Models\SourceSnapshot;
use App\Support\GateStats;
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
 * - token เก็บเข้ารหัส แสดงแค่ 4 ตัวท้าย ดูเต็มไม่ได้ ตั้งใหม่ได้ · ระบบประตูใช้ user + รหัสผ่าน (รหัสผ่านอยู่ช่อง token)
 * - บันทึก = ทดสอบเรียกจริงก่อน ไม่ผ่านไม่บันทึก · เปลี่ยน URL ต้องใส่ token/รหัสผ่านใหม่ (กันส่งไปเครื่องอื่น)
 * - รอบดึงอัตโนมัติแยกระบบ (วินาที · 0 = ดึงเมื่อกดปุ่มเท่านั้น) · ยังไม่เลือก = 10 นาที · ระบบประตูเลือก 10/30 วิ และจำกัดช่วงเวลาได้
 * - ปุ่ม "ดึงข้อมูลใหม่ตอนนี้" ดึงทันที + ล้างสถิติย้อนหลังที่เก็บไว้ (ดึงใหม่ครั้งหน้า)
 */
class ConnectionController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Connections', [
            'sources' => collect(Sources::LIST)->map(function (array $s, string $key) {
                $token = Sources::token($key);
                $setting = Sources::setting($key);
                $months = SourceMonth::where('source', $key)->count();

                return [
                    'key' => $key,
                    'label' => $s['label'],
                    'note' => $s['note'],
                    'example' => $s['example'],
                    'url' => Sources::url($key),
                    'basic' => Sources::usesUser($key),
                    'user' => Sources::usesUser($key) ? Sources::user($key) : null,
                    'token_hint' => $token ? '••••'.mb_substr($token, -4) : null,
                    'fetched_at' => Sources::snapshot($key)?->fetched_at?->toIso8601String(),
                    'error' => Sources::lastError($key),
                    'interval' => Sources::interval($key),
                    'intervals' => Sources::intervals($key),
                    'hours' => ! empty($s['hours']) ? (Sources::hours($key) ?? ['', '']) : null,
                    'stored' => $key === 'gate'
                        ? (($d = GateStats::storedDays()) ? "เก็บไว้แล้ว $d วัน" : null)
                        : ($months ? "เก็บไว้แล้ว $months เดือน" : null),
                    'updated_at' => $setting?->updated_at?->toIso8601String(),
                    'updated_by' => $setting?->editor?->name,
                ];
            })->values(),
        ]);
    }

    public function update(Request $request, string $key): RedirectResponse
    {
        $basic = Sources::usesUser($key);
        $secret = $basic ? 'รหัสผ่าน' : 'token';
        $data = $request->validate([
            'url' => ['required', 'string', 'max:300', 'url:http,https'],
            'token' => ['nullable', 'string', 'max:500'],
            'user' => [$basic ? 'required' : 'nullable', 'string', 'max:100'],
        ], ['url.url' => 'URL ต้องขึ้นต้นด้วย http:// หรือ https://'], ['url' => 'URL', 'token' => $secret, 'user' => 'user']);

        $url = rtrim($data['url'], '/');
        $current = Sources::url($key);
        $user = $basic ? trim($data['user']) : null;
        $token = filled($data['token']) ? trim($data['token']) : null;
        if (! $token && $current && $url !== rtrim($current, '/')) {
            throw ValidationException::withMessages(['token' => "เปลี่ยน URL แล้วต้องใส่{$secret}ใหม่ด้วย"]);
        }
        $token ??= Sources::token($key);
        if (! $token) {
            throw ValidationException::withMessages(['token' => "กรุณาใส่{$secret}"]);
        }

        try {
            $class = Sources::LIST[$key]['class'];
            $payload = $basic ? $class::fetch(null, $url, $token, $user) : $class::fetch(null, $url, $token);
        } catch (SourceError $e) {
            throw ValidationException::withMessages(['url' => 'ทดสอบการเชื่อมต่อไม่ผ่าน: '.$e->getMessage().' · ยังไม่ได้บันทึก']);
        }

        if ($current && $url !== rtrim($current, '/')) {
            Sources::forgetHistory($key); // ระบบใหม่ ข้อมูลย้อนหลังที่เก็บไว้อาจไม่ใช่ของระบบนี้
        }
        Sources::save($key, $url, $token, $request->user(), $user);
        SourceSnapshot::updateOrCreate(['source' => $key], ['payload' => $payload, 'fetched_at' => now()]);
        Cache::forget("source:$key:error");

        return back()->with('success', 'ทดสอบผ่านและบันทึกแล้ว · หน้าแรกแสดงข้อมูลล่าสุดแล้ว');
    }

    public function refresh(string $key): RedirectResponse
    {
        if ($key === 'gate') {
            Sources::forgetHistory($key); // ระบบประตู: ล้างก่อน แล้วรอบนี้ดึงยอดย้อนหลังใหม่ทั้งปีไปพร้อมกัน
        }
        $error = Sources::refresh($key, force: true);
        if (! $error && $key !== 'gate') {
            Sources::forgetHistory($key);
        }

        return $error
            ? back()->with('error', 'ดึงข้อมูลไม่สำเร็จ: '.$error)
            : back()->with('success', 'ดึงข้อมูลล่าสุดแล้ว');
    }

    public function interval(Request $request, string $key): RedirectResponse
    {
        $data = $request->validate(['seconds' => ['required', 'integer', 'in:'.implode(',', Sources::intervals($key))]]);
        $s = (int) $data['seconds'];
        Sources::setInterval($key, $s, $request->user());

        return back()->with('success', match (true) {
            $s === 0 => 'ตั้งเป็นดึงเมื่อกดปุ่มเท่านั้นแล้ว',
            $s < 60 => "ตั้งให้ดึงข้อมูลทุก {$s} วินาทีแล้ว",
            default => 'ตั้งให้ดึงข้อมูลทุก '.intdiv($s, 60).' นาทีแล้ว',
        });
    }

    /** ช่วงเวลาที่ดึงอัตโนมัติ (ระบบประตู) · เว้นว่างทั้งสองช่อง = ไม่จำกัด */
    public function hours(Request $request, string $key): RedirectResponse
    {
        abort_unless(! empty(Sources::LIST[$key]['hours']), 404);
        $data = $request->validate([
            'from' => ['nullable', 'date_format:H:i', 'required_with:to'],
            'to' => ['nullable', 'date_format:H:i', 'required_with:from', 'different:from'],
        ], ['to.different' => 'เวลาเริ่มและเวลาสิ้นสุดต้องไม่เท่ากัน'], ['from' => 'เวลาเริ่ม', 'to' => 'เวลาสิ้นสุด']);
        Sources::setHours($key, $data['from'] ?? null, $data['to'] ?? null, $request->user());

        return back()->with('success', ! empty($data['from'])
            ? "ตั้งให้ดึงอัตโนมัติเฉพาะ {$data['from']}–{$data['to']} น. แล้ว"
            : 'ตั้งให้ดึงอัตโนมัติได้ตลอดเวลาแล้ว');
    }
}

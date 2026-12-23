<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Pins;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** ตั้งค่า PIN (admin เท่านั้น): PIN หน้าแรก + PIN สำนักงานเลขานุการ · admin ดู PIN ปัจจุบันได้ (ผู้ใช้ตกลง 2026-12-23) */
class PinController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Pins', [
            'pins' => collect(Pins::LABELS)->map(function (string $label, string $key) {
                $s = Pins::setting($key);

                return [
                    'key' => $key,
                    'label' => $label,
                    'value' => Pins::get($key),
                    'updated_at' => $s?->updated_at?->toIso8601String(),
                    'updated_by' => $s?->editor?->name,
                ];
            })->values(),
        ]);
    }

    public function update(Request $request, string $key): RedirectResponse
    {
        abort_unless(isset(Pins::LABELS[$key]), 404);

        $data = $request->validate(
            ['pin' => ['required', 'digits:4', 'confirmed']],
            ['pin.digits' => 'PIN ต้องเป็นตัวเลข 4 หลัก', 'pin.confirmed' => 'PIN ทั้งสองช่องไม่ตรงกัน'],
            ['pin' => 'PIN'],
        );

        Pins::set($key, $data['pin'], $request->user());

        $note = $key === 'home' ? ' · เครื่องที่เคยใส่ PIN เดิมต้องใส่ใหม่' : '';

        return back()->with('success', 'บันทึก PIN '.Pins::LABELS[$key].' แล้ว'.$note);
    }
}

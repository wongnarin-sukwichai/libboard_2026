<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * จัดการผู้ใช้หลังบ้าน (admin เท่านั้น)
 * Google login เข้าได้เฉพาะอีเมลที่เพิ่มไว้ที่นี่ · รหัสผ่านไม่บังคับ (ว่าง = ใช้ Google อย่างเดียว)
 */
class UserController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Users', [
            'users' => User::query()->orderByRaw("role = 'admin' desc")->orderBy('name')->get()
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'role' => $u->role,
                    'avatar' => $u->avatar,
                    'is_active' => $u->is_active,
                    'has_password' => filled($u->password),
                    'last_login_at' => $u->last_login_at?->toIso8601String(),
                ]),
            'roles' => collect(User::ROLE_LABELS)->map(fn ($label, $value) => compact('value', 'label'))->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        User::query()->create($data);

        return back()->with('success', "เพิ่มผู้ใช้ {$data['name']} แล้ว");
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $data = $this->validated($request, $user);
        if ($user->is($request->user()) && $data['role'] !== 'admin') {
            return back()->with('error', 'ไม่สามารถลดสิทธิ์ของตัวเองได้');
        }
        if (blank($data['password'] ?? null)) {
            unset($data['password']);
        }
        $user->update($data);

        return back()->with('success', "บันทึกข้อมูล {$user->name} แล้ว");
    }

    public function toggle(Request $request, User $user): RedirectResponse
    {
        if ($user->is($request->user())) {
            return back()->with('error', 'ไม่สามารถระงับบัญชีของตัวเองได้');
        }
        $user->update(['is_active' => ! $user->is_active]);

        return back()->with('success', $user->is_active ? "เปิดใช้งาน {$user->name} แล้ว" : "ระงับ {$user->name} แล้ว");
    }

    private function validated(Request $request, ?User $user = null): array
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);

        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'role' => ['required', Rule::in(User::ROLES)],
            'password' => ['nullable', 'string', 'min:4', 'max:100'],
        ], [], [
            'name' => 'ชื่อ', 'email' => 'อีเมล', 'role' => 'สิทธิ์', 'password' => 'รหัสผ่าน',
        ]);
    }
}

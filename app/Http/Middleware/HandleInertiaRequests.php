<?php

namespace App\Http\Middleware;

use App\Http\Controllers\Auth\LoginController;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function share(Request $request): array
    {
        /** @var User|null $user */
        $user = $request->user();

        return [
            ...parent::share($request),
            'app' => fn () => [
                'name' => config('app.name'),
                'org' => 'สำนักวิทยบริการ มหาวิทยาลัยมหาสารคาม',
                'dev_login' => app()->isLocal(), // [DEV ONLY] ปุ่มทางลัดทดสอบ
            ],
            'auth' => fn () => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->avatar,
                    'role' => $user->role,
                    'role_label' => User::ROLE_LABELS[$user->role] ?? $user->role,
                ] : null,
                'menu' => $user ? $this->menu($user) : [],
            ],
            'login' => fn () => $user ? null : LoginController::options(),
            'flash' => fn () => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
        ];
    }

    /** เมนูหลังบ้านจาก config/menu.php กรองตาม role */
    private function menu(User $user): array
    {
        $allowed = fn (array $entry) => empty($entry['admin_only']) || $user->isAdmin();

        return collect(config('menu'))
            ->filter($allowed)
            ->map(fn (array $m) => ['module' => $m['module'], 'items' => array_values(array_filter($m['items'], $allowed))])
            ->filter(fn (array $m) => $m['items'])
            ->values()
            ->all();
    }
}

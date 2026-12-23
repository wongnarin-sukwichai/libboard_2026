<?php

namespace Tests\Feature;

use App\Support\Pins;
use App\Support\Sources;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

/** สถิติงานบุคคล (LibWork) → แท็บ "บุคคล" ของหมุด 2C หลังใส่ PIN เลขานุการเท่านั้น */
class LibWorkStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setDate(2026, 12, 23)->setTime(10, 0)); // ปีงบ 2570
        config(['inertia.ssr.enabled' => false]);
        Http::preventStrayRequests();
        $this->unlockHome();
        Pins::set('secretary', '4321');
        RateLimiter::clear('pin-secretary:127.0.0.1');
        Sources::save('libwork', 'https://libwork.test', 'work-token', null);
    }

    /** โครงเดียวกับ StatsReport ของ libwork_new (ตัวเลขสมมุติ) */
    public static function payload(int $fy = 2570): array
    {
        $leave = ['sick' => 3, 'personal' => 1.5, 'vacation' => 4, 'other' => 0];

        return [
            'generated_at' => '2026-12-23T09:55:00+07:00', 'fiscal_year' => $fy, 'from' => ($fy - 544).'-10-01', 'to' => ($fy - 543).'-09-30',
            'headcount' => ['total' => 52, 'by_type' => [['name' => 'ข้าราชการ', 'count' => 10], ['name' => 'พนักงานมหาวิทยาลัย', 'count' => 42]]],
            'today' => ['date' => '2026-12-23', 'workday' => true, 'total' => 52, 'present' => 40, 'late' => 5, 'leave' => 3, 'duty' => 2, 'not_checked_in' => 7, 'ot' => 1],
            'totals' => ['people' => 52, 'workdays' => 55, 'present_days' => 2600, 'absent_days' => 20, 'late_count' => 61, 'late_minutes' => 800,
                'leave_days' => $leave, 'leave_total' => 8.5, 'duty_days' => 6, 'ot_hours' => 120.5, 'ot_special_hours' => 3],
            'months' => [['month' => '2026-10', 'label' => 'ตุลาคม 2569', 'present_days' => 900, 'absent_days' => 5, 'leave_days' => $leave, 'leave_total' => 8.5, 'duty_days' => 2, 'late_count' => 20, 'ot_hours' => 40]],
            'departments' => [
                ['name' => 'กลุ่มงานบริการ', 'people' => 12, 'leave_days' => 4, 'duty_days' => 1, 'late_count' => 9, 'absent_days' => 2, 'ot_hours' => 10, 'per_person' => ['leave_days' => 0.33, 'late_count' => 0.75, 'absent_days' => 0.17, 'ot_hours' => 0.83]],
                ['name' => 'กลุ่มงานเล็ก', 'people' => 2, 'leave_days' => 3, 'duty_days' => 0, 'late_count' => 8, 'absent_days' => 1, 'ot_hours' => 0, 'per_person' => ['leave_days' => 1.5, 'late_count' => 4, 'absent_days' => 0.5, 'ot_hours' => 0]],
            ],
        ];
    }

    private function fakeLibWork(): void
    {
        Http::fake(['libwork.test/*' => fn ($r) => Http::response(self::payload((int) ($r['fy'] ?? 2570)))]);
    }

    private function withSecretary()
    {
        return $this->unlockHome()->withCookie(Pins::SECRETARY_COOKIE, Pins::secretaryPass());
    }

    public function test_needs_secretary_pin(): void
    {
        Http::fake();
        $this->unlockHome()->getJson('/secretary/personnel')->assertUnauthorized();
        $this->withCookie(Pins::HOME_COOKIE, 'wrong')->withCookie(Pins::SECRETARY_COOKIE, Pins::secretaryPass())->getJson('/secretary/personnel')->assertUnauthorized();
        Http::assertNothingSent();
    }

    public function test_correct_pin_sets_session_cookie(): void
    {
        $res = $this->from('/')->post('/secretary/pin', ['pin' => '4321'])->assertSessionHas('success');
        $cookie = collect($res->headers->getCookies())->first(fn ($c) => $c->getName() === Pins::SECRETARY_COOKIE);
        $this->assertNotNull($cookie);
        $this->assertSame(0, $cookie->getExpiresTime()); // จำจนปิดเบราว์เซอร์

        $this->from('/')->post('/secretary/pin', ['pin' => '0000'])->assertCookieMissing(Pins::SECRETARY_COOKIE);
    }

    public function test_changing_pin_locks_again(): void
    {
        $this->fakeLibWork();
        $req = $this->withSecretary();
        Pins::set('secretary', '9999');
        $req->getJson('/secretary/personnel')->assertUnauthorized();
    }

    public function test_current_year_hides_small_groups(): void
    {
        $this->fakeLibWork();

        $this->withSecretary()->getJson('/secretary/personnel')->assertOk()
            ->assertJsonPath('stats.fiscal_year', 2570)
            ->assertJsonPath('stats.today.present', 40)
            ->assertJsonPath('stats.totals.leave_total', 8.5)
            ->assertJsonCount(1, 'stats.departments')
            ->assertJsonPath('stats.departments.0.name', 'กลุ่มงานบริการ')
            ->assertJsonPath('stats.departments_hidden', 1)
            ->assertJsonPath('stats.years', [2570, 2569, 2568])
            ->assertJsonMissing(['name' => 'กลุ่มงานเล็ก']);
        Http::assertSent(fn ($r) => $r->url() === 'https://libwork.test/api/stats/summary' && $r->hasHeader('Authorization', 'Bearer work-token'));

        $this->withSecretary()->getJson('/secretary/personnel'); // ยังไม่ถึงรอบ ไม่ดึงซ้ำ
        Http::assertSentCount(1);
    }

    public function test_past_years_stored_and_limited(): void
    {
        $this->fakeLibWork();
        $this->withSecretary()->getJson('/secretary/personnel?fy=2569')->assertOk()->assertJsonPath('stats.fiscal_year', 2569);
        $this->withSecretary()->getJson('/secretary/personnel?fy=2569')->assertOk();
        Http::assertSentCount(1);
        $this->assertDatabaseHas('source_months', ['source' => 'libwork', 'month' => 'fy2569']);

        $this->withSecretary()->getJson('/secretary/personnel?fy=2567')->assertStatus(422);
        $this->withSecretary()->getJson('/secretary/personnel?fy=2571')->assertStatus(422);
    }

    public function test_wrong_year_from_source_is_an_error(): void
    {
        Http::fake(['libwork.test/*' => Http::response(self::payload(2570))]);
        $this->withSecretary()->getJson('/secretary/personnel?fy=2569')->assertStatus(503);
    }

    public function test_not_configured_or_down_shows_no_numbers(): void
    {
        Http::fake(['libwork.test/*' => Http::response(['message' => 'token ไม่ถูกต้อง'], 401)]);
        $this->withSecretary()->getJson('/secretary/personnel')->assertOk()->assertJsonPath('stats', null);
        $this->assertStringContainsString('401', Sources::lastError('libwork')['message']);
    }

    public function test_not_in_public_dashboard(): void
    {
        Http::fake();
        $this->withSecretary()->getJson('/data/dashboard')->assertOk()->assertJsonMissingPath('personnel');
        Http::assertNothingSent();
    }

    public function test_lock_forgets_cookie_and_home_prop(): void
    {
        $this->unlockHome()->get('/')->assertInertia(fn ($p) => $p->component('Home')->where('secretaryOpen', false));
        $this->withSecretary()->get('/')->assertInertia(fn ($p) => $p->where('secretaryOpen', true));

        $res = $this->withSecretary()->postJson('/secretary/lock')->assertOk();
        $cookie = collect($res->headers->getCookies())->first(fn ($c) => $c->getName() === Pins::SECRETARY_COOKIE);
        $this->assertTrue($cookie->isCleared());
    }
}

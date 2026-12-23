<?php

namespace Tests\Feature;

use App\Models\SourceSnapshot;
use App\Support\Pins;
use App\Support\Sources;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** สถิติคอมพิวเตอร์ (ComLib) → หมุด 3C + หน้าต่างสถิติคอมพิวเตอร์ */
class ComLibStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setDate(2026, 12, 23)->setTime(14, 0));
        config(['inertia.ssr.enabled' => false]);
        $this->unlockHome();
        Http::preventStrayRequests();
        Sources::save('comlib', 'https://smartlib.test/comlibmsu/', 'test-key', null);
    }

    /** โครงเดียวกับที่ API ส่งจริง (ตัวเลขสมมุติ · topUsers ใช้อีเมลสมมุติ) */
    public static function payload(string $month = '2026-12'): array
    {
        return [
            'month' => $month, 'generatedAt' => '2026-12-23T06:39:18.767Z',
            'totals' => ['sessions' => 1725, 'hours' => 2776.13, 'uniqueUsers' => 636, 'activeMachines' => 141, 'machineCount' => 203, 'activeZones' => 5, 'zoneCount' => 6, 'averageSessionMinutes' => 96.56],
            'previous' => ['month' => '2026-11', 'sessions' => 838, 'hours' => 1209.8, 'uniqueUsers' => 293],
            'change' => ['sessions' => 105.85, 'hours' => 129.47, 'uniqueUsers' => 117.06],
            'leadingZone' => ['zone' => 'DLP', 'machineCount' => 24, 'sessionCount' => 1152, 'hours' => 1852.71, 'activeMachines' => 24, 'share' => 66.78],
            'zones' => [
                ['zone' => 'A-407', 'machineCount' => 50, 'sessionCount' => 0, 'hours' => 0, 'activeMachines' => 0, 'share' => 0],
                ['zone' => 'ชั้น-3', 'machineCount' => 21, 'sessionCount' => 158, 'hours' => 200, 'activeMachines' => 18, 'share' => 9.16],
                ['zone' => 'DLP', 'machineCount' => 24, 'sessionCount' => 1152, 'hours' => 1852.71, 'activeMachines' => 24, 'share' => 66.78],
                ['zone' => 'ZONE-NEW', 'machineCount' => 3, 'sessionCount' => 2, 'hours' => 1, 'activeMachines' => 1, 'share' => 0.1],
            ],
            'topMachines' => [['machineId' => 'PC-176', 'zone' => 'DLP', 'sessionCount' => 71, 'hours' => 115.55]],
            'topUsers' => [['userEmail' => 'someone@example.test', 'sessionCount' => 40, 'hours' => 73.43]],
            'daily' => [['date' => '2026-12-01', 'sessionCount' => 53, 'hours' => 99.01, 'uniqueUsers' => 40]],
            'hourly' => array_map(fn ($h) => ['hour' => $h, 'sessionCount' => $h >= 8 && $h <= 19 ? $h * 10 : 0], range(0, 23)),
            'weekday' => [['weekday' => 0, 'sessionCount' => 102]],
        ];
    }

    public function test_fetches_maps_and_drops_personal_data(): void
    {
        Http::fake(['smartlib.test/*' => Http::response(self::payload())]);

        $this->getJson('/data/dashboard')->assertOk()
            ->assertJsonPath('complab.sessions', 1725)
            ->assertJsonPath('complab.change', 105.85)
            ->assertJsonPath('complab.previous', 838)
            ->assertJsonPath('complab.monthText', 'ธันวาคม 2569')
            ->assertJsonPath('complab.leading', ['short' => 'DLP', 'label' => 'DLP', 'sessions' => 1152, 'share' => 66.78])
            ->assertJsonPath('complab.zones.1.short', 'ชั้น 3')
            ->assertJsonPath('complab.zones.3.label', 'ZONE-NEW') // โซนที่ยังไม่ได้ตั้งชื่อ = รหัสจาก API
            ->assertJsonPath('complab.top.0', ['id' => 'PC-176', 'zone' => 'DLP', 'sessions' => 71])
            ->assertJsonPath('complab.hourly', [80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 0]) // 08–20 น.
            ->assertJsonPath('complab.stale', false);

        Http::assertSent(fn ($r) => $r->url() === 'https://smartlib.test/comlibmsu/api/admin/stats/usage?year=2026&month=12&limit=10' && $r->hasHeader('X-API-Key', 'test-key'));

        $stored = json_encode(SourceSnapshot::where('source', 'comlib')->value('payload'));
        $this->assertStringNotContainsString('someone@example.test', $stored);
        $this->assertStringNotContainsString('topUsers', $stored);
        $this->assertStringNotContainsString('someone@example.test', $this->getJson('/data/dashboard')->getContent());
        $this->assertStringNotContainsString('test-key', $this->get('/')->getContent());
    }

    public function test_no_numbers_when_never_fetched(): void
    {
        Http::fake(['smartlib.test/*' => Http::response(['error' => 'Forbidden.'], 403)]);

        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('complab', null);
        $this->assertDatabaseCount('source_snapshots', 0);
    }

    public function test_history_only_for_allowed_months(): void
    {
        Http::fake(['smartlib.test/*' => fn ($r) => Http::response(self::payload(sprintf('%04d-%02d', $r['year'], $r['month'])))]);

        $this->getJson('/data/history/comlib?month=2026-11')->assertOk()->assertJsonPath('month', '2026-11')->assertJsonPath('monthText', 'พฤศจิกายน 2569');
        $this->getJson('/data/history/comlib?month=2026-10')->assertOk();
        $this->getJson('/data/history/comlib?month=2026-09')->assertStatus(422);
        $this->getJson('/data/history/comlib?month=2025-12')->assertStatus(422); // ปีก่อนมีเฉพาะ LibRoom

        $this->getJson('/data/history/comlib?month=2026-11'); // ครั้งที่สองมาจากฐาน (เก็บถาวร)
        Http::assertSentCount(2);
    }

    public function test_history_needs_home_pin(): void
    {
        $this->withCookie(Pins::HOME_COOKIE, 'wrong')->getJson('/data/history/comlib?month=2026-11')->assertUnauthorized();
    }
}

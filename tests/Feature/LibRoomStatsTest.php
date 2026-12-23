<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\SourceSnapshot;
use App\Support\Sources;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LibRoomStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['inertia.ssr.enabled' => false]); // ไม่ให้คำขอภายในของ Inertia ปนกับคำขอไป LibRoom
        $this->unlockHome();
        Http::preventStrayRequests();
        Sources::save('libroom', 'https://libroom.test/app/', 'secret-token', null);
    }

    private function zone(int $id, string $title, array $rooms, array $hourly, int $today, int $nov = 0): array
    {
        return [
            'id' => $id, 'title' => $title, 'monthly' => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, $nov, array_sum($rooms)],
            'rooms' => array_map(fn ($t, $c) => ['id' => 1, 'title' => $t, 'count' => $c], array_keys($rooms), $rooms),
            'hourly' => array_map(fn ($h, $c) => ['hour' => $h, 'count' => $c], array_keys($hourly), $hourly),
            'bookings_today' => $today,
        ];
    }

    private function payload(): array
    {
        $names = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

        return [
            'generated_at' => '2026-12-21T16:00:00+07:00', 'unit' => 'คน', 'month' => '2026-12',
            'months' => array_map(fn ($n, $i) => ['key' => sprintf('2026-%02d', $i + 1), 'label' => "$n 2569"], $names, array_keys($names)),
            'month_over_month' => [
                'current_range' => '1–21 ธันวาคม 2569', 'previous_range' => '1–21 พฤศจิกายน 2569',
                'locations' => [['id' => 1, 'title' => 'อาคาร A', 'current' => 20, 'previous' => 7], ['id' => 2, 'title' => 'อาคาร B', 'current' => 5, 'previous' => 0]],
            ],
            'locations' => [
                ['id' => 1, 'title' => 'อาคาร A', 'zones' => [
                    $this->zone(1, 'ห้องเรียนรู้ A', ['A-01' => 3, 'A-02' => 1], [9 => 2, 15 => 4], 2, 6),
                    $this->zone(2, 'ห้องเรียนรู้ B', ['B-01' => 7], [15 => 5, 21 => 9], 1),
                    $this->zone(3, 'ห้องเรียนรู้ C', ['C-01' => 2], [], 0),
                    $this->zone(4, 'PAVILION ROOM', ['Pavilion 01' => 4, 'Pavilion 02' => 0], [8 => 1, 20 => 3], 5),
                    $this->zone(5, 'NAP Zone', ['NAP-01' => 3], [13 => 3], 1),
                ]],
                ['id' => 2, 'title' => 'อาคาร B', 'zones' => [$this->zone(9, 'Study Room', ['Study Room-01' => 5], [10 => 5], 3)]],
            ],
        ];
    }

    public function test_fetches_and_maps_libroom_data(): void
    {
        Http::fake(['libroom.test/*' => Http::response($this->payload())]);

        $this->getJson('/data/dashboard')->assertOk()
            ->assertJsonPath('rooms.by_room', ['ห้อง A' => 4, 'ห้อง B' => 7, 'ห้อง C' => 2])
            ->assertJsonPath('rooms.bookings_today', 3)
            // 08–20 น. 13 ช่อง: 9 น. = 2, 15 น. = 4 + 5 · 21 น. อยู่นอกกราฟ
            ->assertJsonPath('rooms.hourly_month', [0, 2, 0, 0, 0, 0, 0, 9, 0, 0, 0, 0, 0])
            ->assertJsonPath('booths', ['bookings_today' => 5, 'by_room' => ['Pavilion 01' => 4, 'Pavilion 02' => 0], 'hourly_month' => [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]])
            ->assertJsonPath('nap.by_room', ['NAP-01' => 3])
            ->assertJsonPath('usage.current', 11)
            ->assertJsonPath('usage.months.11', 'ธ.ค.')
            ->assertJsonPath('usage.monthText', 'ธันวาคม 2569')
            ->assertJsonPath('usage.yearText', 'มกราคม – ธันวาคม 2569')
            ->assertJsonPath('usage.mom', ['current' => '1–21 ธ.ค. 2569', 'previous' => '1–21 พ.ย. 2569'])
            ->assertJsonPath('usage.locations.0', ['id' => 1, 'title' => 'อาคาร A', 'current' => 20, 'previous' => 7])
            ->assertJsonPath('usage.zones.5.loc', 2)
            ->assertJsonPath('usage.zones.0.monthly.10', 6)
            ->assertJsonPath('usage.stale', false);

        Http::assertSent(fn ($r) => $r->url() === 'https://libroom.test/app/api/stats/usage/summary' && $r->hasHeader('Authorization', 'Bearer secret-token'));
        $this->assertStringNotContainsString('secret-token', $this->get('/')->getContent());
    }

    public function test_refetches_only_when_older_than_ten_minutes(): void
    {
        Http::fake(['libroom.test/*' => Http::response($this->payload())]);

        $this->getJson('/data/dashboard');
        $this->getJson('/data/dashboard');
        Http::assertSentCount(1);

        $this->travel(11)->minutes();
        $this->getJson('/data/dashboard');
        Http::assertSentCount(2);
    }

    public function test_home_page_itself_never_waits_for_libroom(): void
    {
        Http::fake();
        $this->get('/')->assertOk();
        Http::assertNothingSent();
    }

    public function test_keeps_last_data_when_libroom_fails_and_retries_after_a_minute(): void
    {
        $down = true;
        Http::fake(['libroom.test/*' => function () use (&$down) {
            return $down ? Http::response('', 500) : Http::response($this->payload());
        }]);
        SourceSnapshot::create(['source' => 'libroom', 'payload' => $this->payload(), 'fetched_at' => now()->subHour()]);

        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('rooms.bookings_today', 3)->assertJsonPath('usage.stale', true);
        $this->getJson('/data/dashboard');
        Http::assertSentCount(1);

        $down = false;
        $this->travel(2)->minutes();
        $this->getJson('/data/dashboard')->assertJsonPath('usage.stale', false);
        Http::assertSentCount(2);
    }

    public function test_shows_no_numbers_when_never_fetched(): void
    {
        foreach ([Http::response(['message' => 'Unauthorized'], 401), Http::response(['hello' => 'world']), Http::response('<html>')] as $bad) {
            Cache::flush();
            Http::swap(new \Illuminate\Http\Client\Factory);
            Http::fake(['libroom.test/*' => $bad]);
            $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('rooms', null)->assertJsonPath('usage', null);
        }
        $this->assertDatabaseCount('source_snapshots', 0);
    }

    public function test_does_nothing_when_not_configured(): void
    {
        Http::fake();
        Setting::query()->where('key', 'like', 'api.libroom.%')->delete();
        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('booths', null);
        Http::assertNothingSent();
    }

    public function test_history_months_and_last_year(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 23));
        Http::fake(['libroom.test/*' => function ($r) {
            $p = $this->payload();
            $p['month'] = $r['month'];
            if (str_starts_with($r['month'], '2025')) {
                $p['months'] = array_map(fn ($m) => ['key' => str_replace('2026', '2025', $m['key']), 'label' => str_replace('2569', '2568', $m['label'])], $p['months']);
            }

            return Http::response($p);
        }]);

        $this->getJson('/data/history/libroom?month=2026-11')->assertOk()
            ->assertJsonPath('month', '2026-11')->assertJsonPath('current', 10)->assertJsonPath('monthText', 'พฤศจิกายน 2569')->assertJsonPath('stale', false);
        $this->getJson('/data/history/libroom?month=2025-12')->assertOk()->assertJsonPath('yearText', 'มกราคม – ธันวาคม 2568');
        $this->getJson('/data/history/libroom?month=2026-09')->assertStatus(422);
        Http::assertSent(fn ($r) => $r->url() === 'https://libroom.test/app/api/stats/usage/summary?month=2026-11');
    }

    public function test_history_with_old_libroom_api_is_an_error_not_wrong_numbers(): void
    {
        // LibRoom บน host ที่ยังไม่อัปเดต ไม่สนใจ ?month= แล้วส่งเดือนนี้กลับมา → ต้องไม่แสดงเป็นข้อมูลเดือนก่อน
        $this->travelTo(now()->setDate(2026, 12, 23));
        Http::fake(['libroom.test/*' => Http::response($this->payload())]);

        $this->getJson('/data/history/libroom?month=2026-11')->assertStatus(503);
    }
}

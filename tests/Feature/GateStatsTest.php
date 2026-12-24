<?php

namespace Tests\Feature;

use App\Models\GateDay;
use App\Models\User;
use App\Support\Sources;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** ระบบประตู → หมุด 2A, KPI ผู้เข้าใช้, ชีพจร, หน้าต่างสถิติประตู */
class GateStatsTest extends TestCase
{
    use RefreshDatabase;

    /** คำขอที่ระบบประตูได้รับ [startdate, Enddate] */
    private array $calls = [];

    /** ยอดเข้าวันนี้ของอาคารเอ · $fail = HTTP status ที่ต้นทางตอบแทน (จำลองล่ม) */
    private int $todayA = 106;

    private ?int $fail = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(CarbonImmutable::create(2026, 12, 24, 10, 0));
        config(['inertia.ssr.enabled' => false]);
        $this->unlockHome();
        Http::preventStrayRequests();
        Sources::save('gate', 'http://gate.test:8080/', 'secret-pass', null, 'admin');
        Sources::setInterval('gate', 10, null);
        $this->fakeGate();
    }

    /** ต้นทางตอบยอดรายวันในช่วงที่ขอ: อาคารเอ เข้า = วันที่×10, อาคารบี เข้า 5 ออก 2, msu space เข้า 1 · วันนี้อาคารเอ = $todayA */
    private function fakeGate(): void
    {
        Http::fake(['gate.test:8080/*' => function (Request $r) {
            $this->calls[] = [$r['startdate'], $r['Enddate']];
            if ($this->fail) {
                return Http::response('Internal Server Error', $this->fail);
            }
            $from = CarbonImmutable::createFromFormat('!m/d/Y', $r['startdate']);
            $to = CarbonImmutable::createFromFormat('!m/d/Y', $r['Enddate']);
            $rows = [];
            for ($d = $from; $d->lte($to); $d = $d->addDay()) {
                $c = $d->format('Y-m-d').'T00:00:00';
                $a = $d->isToday() ? $this->todayA : $d->day * 10;
                array_push($rows,
                    ['Column1' => $c, 'gate_name' => 'อาคารเอ', 'total' => $a, 'status' => 1],
                    ['Column1' => $c, 'gate_name' => 'อาคารบี', 'total' => 5, 'status' => 1],
                    ['Column1' => $c, 'gate_name' => 'อาคารบี', 'total' => 2, 'status' => 0],
                    ['Column1' => $c, 'gate_name' => 'msu space', 'total' => 1, 'status' => 1],
                );
            }

            return Http::response($rows);
        }]);
    }

    public function test_today_and_backfill_in_one_request(): void
    {
        $this->getJson('/data/dashboard')->assertOk()
            ->assertJsonPath('gate.in_today', 112) // 106 + 5 + 1 (รวม MSU Space)
            ->assertJsonPath('gate.today', [106, 5, 1])
            ->assertJsonPath('gate.yesterday', 236) // 23×10 + 5 + 1
            ->assertJsonPath('gate.gates.0', ['key' => 'A', 'title' => 'อาคารเอ', 'short' => 'อาคาร A', 'loc' => 1])
            ->assertJsonPath('gate.gates.2.key', 'S')
            ->assertJsonPath('gate.monthText', 'ธันวาคม 2569')
            ->assertJsonCount(24, 'gate.days')
            ->assertJsonPath('gate.daily.0.23', 106)
            ->assertJsonPath('gate.in_month', array_sum(range(10, 230, 10)) + 106 + 24 * 6)
            ->assertJsonCount(12, 'gate.months');

        // วันที่แบบ เดือน/วัน/ปี · Basic Auth · ไม่ส่งรหัสสมาชิก (รายบุคคล)
        $this->assertSame([['12/24/2026', '12/24/2026'], ['01/01/2026', '12/23/2026']], $this->calls);
        Http::assertSent(fn (Request $r) => $r->url() === 'http://gate.test:8080/Action/GetDataacc' && $r->method() === 'POST'
            && $r->hasHeader('Authorization', 'Basic '.base64_encode('admin:secret-pass')) && $r['memberno'] === '' && $r['Type'] === 'H');
        $this->assertSame(357 * 3, GateDay::count()); // 1 ม.ค.–23 ธ.ค. × 3 อาคาร (วันนี้ไม่เก็บ)
    }

    public function test_fast_interval_refetches_only_today_and_builds_pulse(): void
    {
        $this->getJson('/data/dashboard');
        $this->calls = [];

        $this->travel(5)->seconds();
        $this->getJson('/data/dashboard');
        $this->assertSame([], $this->calls); // ยังไม่ถึง 10 วิ

        $this->todayA = 110;
        $this->travel(6)->seconds();
        $this->getJson('/data/dashboard')->assertOk()
            ->assertJsonPath('gate.in_today', 116)
            ->assertJsonPath('gate.pulse.0.1', 4) // เข้าเพิ่ม 4 คนระหว่างสองรอบ
            ->assertJsonPath('gate.pulse.0.2', [4, 0, 0]); // แยกอาคาร A, B, MSU Space
        $this->assertSame([['12/24/2026', '12/24/2026']], $this->calls); // วันที่จบแล้วไม่ดึงซ้ำ
    }

    public function test_next_day_fetches_yesterday_once(): void
    {
        $this->getJson('/data/dashboard');
        $this->calls = [];

        $this->travelTo(CarbonImmutable::create(2026, 12, 25, 9, 0));
        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('gate.yesterday', 246); // ยอดสุดท้ายของวันที่ 24 = 240 + 6
        $this->assertSame([['12/25/2026', '12/25/2026'], ['12/24/2026', '12/24/2026']], $this->calls);
    }

    public function test_outside_hours_does_not_fetch(): void
    {
        Sources::setHours('gate', '07:00', '09:00', null);
        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('gate', null);
        Http::assertNothingSent();
    }

    public function test_last_year_fetched_once_when_chosen(): void
    {
        $this->getJson('/data/history/gate?month=2025-12')->assertOk()
            ->assertJsonPath('yearText', 'มกราคม – ธันวาคม 2568')
            ->assertJsonCount(31, 'days')
            ->assertJsonPath('monthly.0.11', array_sum(range(10, 310, 10)));
        $this->getJson('/data/history/gate?month=2025-12')->assertOk();
        $this->assertSame([['01/01/2025', '12/31/2025']], $this->calls);
        $this->getJson('/data/history/gate?month=2025-10')->assertStatus(422);
    }

    public function test_source_error_keeps_last_numbers(): void
    {
        $this->getJson('/data/dashboard')->assertJsonPath('gate.in_today', 112);
        $this->fail = 500;
        $this->travel(2)->minutes();
        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('gate.in_today', 112)->assertJsonPath('gate.stale', true);
    }

    public function test_admin_saves_user_and_password(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->put('/admin/connections/gate', ['url' => 'http://other.test:8080', 'user' => 'admin', 'token' => ''])
            ->assertSessionHasErrors('token'); // เปลี่ยน URL ต้องใส่รหัสผ่านใหม่

        $this->actingAs($admin)->put('/admin/connections/gate', ['url' => 'http://gate.test:8080', 'user' => 'viewer', 'token' => 'new-pass'])
            ->assertSessionHas('success');
        $this->assertSame('viewer', Sources::user('gate'));
        Http::assertSent(fn (Request $r) => $r->hasHeader('Authorization', 'Basic '.base64_encode('viewer:new-pass')));

        $this->actingAs($admin)->put('/admin/connections/gate/interval', ['seconds' => 10])->assertSessionHas('success');
        $this->actingAs($admin)->put('/admin/connections/gate/hours', ['from' => '07:00', 'to' => '21:00'])->assertSessionHas('success');
        $this->assertSame(['07:00', '21:00'], Sources::hours('gate'));
        $this->actingAs($admin)->put('/admin/connections/gate/hours', ['from' => '', 'to' => ''])->assertSessionHas('success');
        $this->assertNull(Sources::hours('gate'));
    }

    public function test_wrong_password_is_explained(): void
    {
        $this->fail = 401;
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->put('/admin/connections/gate', ['url' => 'http://gate.test:8080', 'user' => 'admin', 'token' => 'bad'])
            ->assertSessionHasErrors(['url' => 'ทดสอบการเชื่อมต่อไม่ผ่าน: user หรือรหัสผ่านไม่ถูกต้อง (HTTP 401) · ยังไม่ได้บันทึก']);
    }
}

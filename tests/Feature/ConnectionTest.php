<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Sources;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** หลังบ้าน "เชื่อมต่อระบบ" (admin เท่านั้น) */
class ConnectionTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        config(['inertia.ssr.enabled' => false]);
        Http::preventStrayRequests();
        Sources::save('comlib', 'https://env.test/comlib', 'env-token-1234', null);
        $this->admin = User::factory()->admin()->create(['name' => 'ผู้ดูแล']);
    }

    public function test_page_shows_only_token_hint(): void
    {
        $this->actingAs($this->admin)->get('/admin/connections')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Connections')
                ->where('sources.1.key', 'comlib')
                ->where('sources.1.url', 'https://env.test/comlib')
                ->where('sources.1.token_hint', '••••1234')
                ->where('sources.0.url', null))
            ->assertDontSee('env-token-1234');
    }

    public function test_save_tests_first_and_stores_encrypted(): void
    {
        Http::fake(['new.test/*' => Http::response(ComLibStatsTest::payload())]);

        $this->actingAs($this->admin)->from('/admin/connections')
            ->put('/admin/connections/comlib', ['url' => 'https://new.test/comlib/', 'token' => 'new-token-9999'])
            ->assertRedirect('/admin/connections')->assertSessionHas('success');

        $this->assertSame('https://new.test/comlib', Sources::url('comlib'));
        $this->assertSame('new-token-9999', Sources::token('comlib'));
        $this->assertNotSame('new-token-9999', DB::table('settings')->where('key', 'api.comlib.token')->value('value'));
        $this->assertDatabaseHas('source_snapshots', ['source' => 'comlib']);
        Http::assertSent(fn ($r) => $r->hasHeader('X-API-Key', 'new-token-9999'));
    }

    public function test_failed_test_does_not_save(): void
    {
        Http::fake(['new.test/*' => Http::response(['error' => 'Forbidden.'], 403)]);

        $this->actingAs($this->admin)->put('/admin/connections/comlib', ['url' => 'https://new.test/comlib', 'token' => 'bad'])
            ->assertSessionHasErrors('url');
        $this->assertSame('https://env.test/comlib', Sources::url('comlib'));
    }

    public function test_changing_url_requires_new_token(): void
    {
        Http::fake();

        $this->actingAs($this->admin)->put('/admin/connections/comlib', ['url' => 'https://other.test/comlib', 'token' => ''])
            ->assertSessionHasErrors('token');
        Http::assertNothingSent(); // token เดิมไม่ถูกส่งไป URL ใหม่
    }

    public function test_same_url_keeps_old_token(): void
    {
        Http::fake(['env.test/*' => Http::response(ComLibStatsTest::payload())]);

        $this->actingAs($this->admin)->put('/admin/connections/comlib', ['url' => 'https://env.test/comlib', 'token' => ''])
            ->assertSessionHas('success');
        $this->assertSame('env-token-1234', Sources::token('comlib'));
    }

    public function test_refresh_now_reports_error(): void
    {
        Http::fake(['env.test/*' => Http::response('', 404)]);

        $this->actingAs($this->admin)->post('/admin/connections/comlib/refresh')->assertSessionHas('error');
        $this->assertStringContainsString('404', Sources::lastError('comlib')['message']);
    }

    public function test_staff_cannot_open(): void
    {
        $staff = User::factory()->staff()->create();

        $this->actingAs($staff)->get('/admin/connections')->assertForbidden();
        $this->actingAs($staff)->put('/admin/connections/comlib', ['url' => 'https://x.test', 'token' => 'x'])->assertForbidden();
    }

    public function test_interval_per_source_and_manual_mode(): void
    {
        Http::fake(['env.test/*' => Http::response(ComLibStatsTest::payload())]);
        $this->assertSame(600, Sources::interval('comlib')); // ยังไม่เลือก = 10 นาที

        $this->actingAs($this->admin)->put('/admin/connections/comlib/interval', ['seconds' => 10])->assertSessionHasErrors('seconds'); // 10 วิ เฉพาะระบบประตู
        $this->actingAs($this->admin)->put('/admin/connections/comlib/interval', ['seconds' => 0])->assertSessionHas('success');
        $this->assertSame(0, Sources::interval('comlib'));
        $this->assertSame(600, Sources::interval('libroom'));

        // ดึงเมื่อกดปุ่มเท่านั้น: เปิดหน้าแรกไม่ดึง
        $this->unlockHome()->getJson('/data/dashboard')->assertOk()->assertJsonPath('complab', null);
        Http::assertNothingSent();

        // กดปุ่ม = ดึง
        $this->actingAs($this->admin)->post('/admin/connections/comlib/refresh')->assertSessionHas('success');
        Http::assertSentCount(1);

        // ตั้ง 1 นาที: ผ่านไป 2 นาทีแล้วเปิดหน้าแรก = ดึงใหม่
        $this->actingAs($this->admin)->put('/admin/connections/comlib/interval', ['seconds' => 60]);
        $this->travel(2)->minutes();
        $this->unlockHome()->getJson('/data/dashboard')->assertOk();
        Http::assertSentCount(2);
    }

    public function test_refresh_button_clears_stored_history(): void
    {
        Http::fake(['env.test/*' => fn ($r) => Http::response(ComLibStatsTest::payload(sprintf('%04d-%02d', $r['year'], $r['month'])))]);
        $this->travelTo(now()->setDate(2026, 12, 23));

        $this->unlockHome()->getJson('/data/history/comlib?month=2026-11')->assertOk();
        $this->assertDatabaseHas('source_months', ['source' => 'comlib', 'month' => '2026-11']);
        $this->getJson('/data/history/comlib?month=2026-11')->assertOk();
        Http::assertSentCount(1); // ครั้งที่สองอ่านจากฐาน

        $this->actingAs($this->admin)->post('/admin/connections/comlib/refresh')->assertSessionHas('success');
        $this->assertDatabaseCount('source_months', 0);
    }

    public function test_staff_cannot_change_interval(): void
    {
        $this->actingAs(User::factory()->create())->put('/admin/connections/comlib/interval', ['seconds' => 0])->assertForbidden();
    }
}

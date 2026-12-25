<?php

namespace Tests\Feature;

use App\Models\SourceSnapshot;
use App\Models\User;
use App\Support\Sources;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** สถิติ E-TRAINING → หมุด 4D + หน้าต่างสถิติ E-TRAINING */
class ETrainingStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setDate(2026, 12, 25)->setTime(10, 0));
        config(['inertia.ssr.enabled' => false]);
        $this->unlockHome();
        Http::preventStrayRequests();
    }

    /** โครงเดียวกับที่ API ส่งจริง (ตัวเลขสมมุติ) */
    public static function payload(): array
    {
        return [
            'generatedAt' => '2026-12-25T02:36:37.352Z',
            'summary' => [
                'learners' => 100, 'organizations' => 1, 'courses' => 2,
                'enrollments' => ['total' => 150, 'inProgress' => 50, 'completed' => 100, 'completionRate' => 66.7],
                'quizAttempts' => ['total' => 80, 'passed' => 78, 'passRate' => 97.5],
            ],
            'facultyStats' => [['name' => 'คณะ ก', 'count' => 30], ['name' => 'คณะ ข', 'count' => 70]],
            'categoryStats' => [['name' => 'AI For Life', 'count' => 150, 'courses' => [['id' => 1, 'title' => 'หลักสูตร  หนึ่ง ', 'count' => 150]]]],
            'popularCourses' => [['id' => 1, 'title' => 'หลักสูตร  หนึ่ง ', 'categoryName' => 'AI For Life', 'enrollments' => 150]],
            'podcasts' => ['totalPublished' => 1, 'totalViews' => 9, 'videos' => [['id' => 1, 'title' => 'ตอน 1', 'youtubeVideoId' => 'x', 'category' => null, 'viewCount' => 9]]],
            'libraryTalks' => ['totalPublished' => 0, 'totalViews' => 0, 'videos' => []],
            'monthlyRegistrations' => [['month' => '2026-10', 'count' => 60], ['month' => '2026-12', 'count' => 90]],
            'recentLearners' => [['email' => 'someone@example.test']], // สมมุติว่าต้นทางเพิ่มข้อมูลรายบุคคลภายหลัง
        ];
    }

    public function test_fetches_and_maps(): void
    {
        Sources::save('etraining', 'https://training.test/etraining/', 'test-key', null);
        Http::fake(['training.test/*' => Http::response(self::payload())]);

        $this->getJson('/data/dashboard')->assertOk()
            ->assertJsonPath('a410.learners', 100)
            ->assertJsonPath('a410.enrollments', ['total' => 150, 'completed' => 100, 'inProgress' => 50, 'rate' => 66.7])
            ->assertJsonPath('a410.quiz.rate', 97.5)
            ->assertJsonPath('a410.faculties.0', ['name' => 'คณะ ข', 'count' => 70]) // เรียงมากไปน้อย
            ->assertJsonPath('a410.popular.0.title', 'หลักสูตร หนึ่ง')
            ->assertJsonPath('a410.podcasts.items.0', ['title' => 'ตอน 1', 'count' => 9])
            ->assertJsonPath('a410.monthly', [['month' => '2026-10', 'count' => 60], ['month' => '2026-11', 'count' => 0], ['month' => '2026-12', 'count' => 90]])
            ->assertJsonPath('a410.stale', false);

        // ต้องมี / ท้าย ไม่งั้นต้นทางตอบ 308
        Http::assertSent(fn ($r) => $r->url() === 'https://training.test/etraining/api/public/analytics/' && $r->hasHeader('Authorization', 'Bearer test-key'));
        $this->assertStringNotContainsString('someone@example.test', json_encode(SourceSnapshot::where('source', 'etraining')->value('payload')));
        $this->assertStringNotContainsString('test-key', $this->get('/')->getContent());
    }

    public function test_no_numbers_when_not_configured_or_bad_data(): void
    {
        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('a410', null);

        Sources::save('etraining', 'https://training.test/etraining', 'test-key', null);
        Http::fake(['training.test/*' => Http::response(['summary' => []])]);
        $this->getJson('/data/dashboard')->assertOk()->assertJsonPath('a410', null);
        $this->assertDatabaseCount('source_snapshots', 0);
    }

    public function test_admin_can_save_connection(): void
    {
        Http::fake(['training.test/*' => Http::response(self::payload())]);

        $this->actingAs(User::factory()->admin()->create())
            ->put('/admin/connections/etraining', ['url' => 'https://training.test/etraining', 'token' => 'test-key'])
            ->assertSessionHasNoErrors()->assertSessionHas('success');
        $this->assertDatabaseHas('source_snapshots', ['source' => 'etraining']);
    }
}

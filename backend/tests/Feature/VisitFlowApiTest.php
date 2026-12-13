<?php

namespace Tests\Feature;

use App\Models\Activity;
use App\Models\Entity;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;
use Tests\TestCase;

class VisitFlowApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function tokenFor(string $email): string
    {
        $user = User::where('email', $email)->firstOrFail();

        /** @var string $token */
        $token = JWTAuth::fromUser($user);

        return $token;
    }

    public function test_protected_endpoints_reject_unauthenticated_requests(): void
    {
        $this->getJson('/api/activities')->assertStatus(401);
        $this->postJson('/api/activities', [])->assertStatus(401);
        $this->getJson('/api/entities')->assertStatus(401);
        $this->getJson('/api/sales')->assertStatus(401);
    }

    public function test_jwt_login_me_and_logout_flow(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'supervisor@visitflow.test',
            'password' => 'password123',
        ]);

        $login->assertOk()
            ->assertJsonStructure(['accessToken', 'tokenType', 'expiresIn', 'user' => ['id', 'name', 'email', 'role']]);

        $token = $login->json('accessToken');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'supervisor@visitflow.test');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/auth/logout')
            ->assertOk();

        // Invalid credentials must fail with 401.
        $this->postJson('/api/auth/login', [
            'email' => 'supervisor@visitflow.test',
            'password' => 'wrong-password',
        ])->assertStatus(401);
    }

    public function test_combined_filters_and_inclusive_date_range_with_consistent_summary(): void
    {
        $token = $this->tokenFor('supervisor@visitflow.test');

        // Exact boundary dates (2026-03-04 to 2026-03-04) must be inclusive.
        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/activities?segment=B2G&status=VISITED&from=2026-03-04&to=2026-03-04&search=melati');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.entityName', 'Kantor Layanan Melati')
            ->assertJsonPath('data.0.segment', 'B2G')
            ->assertJsonPath('data.0.status', 'VISITED')
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('summary.visited', 1)
            ->assertJsonPath('summary.notVisited', 0);

        // Full March 2026 B2B filter must have consistent summary counts.
        $marchB2b = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/activities?segment=B2B&from=2026-03-01&to=2026-03-31');

        $marchB2b->assertOk();
        $data = $marchB2b->json('data');
        $summary = $marchB2b->json('summary');

        $this->assertSame(count($data), $summary['total']);
        $this->assertSame(
            collect($data)->where('status', 'VISITED')->count(),
            $summary['visited']
        );
        $this->assertSame(
            collect($data)->where('status', 'NOT_VISITED')->count(),
            $summary['notVisited']
        );
    }

    public function test_invalid_filter_parameters_return_422(): void
    {
        $token = $this->tokenFor('supervisor@visitflow.test');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/activities?segment=INVALID')
            ->assertStatus(422);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/activities?from=2026-03-20&to=2026-03-10')
            ->assertStatus(422);
    }

    public function test_create_visit_plan_validation_and_persistence_with_sales_name(): void
    {
        $token = $this->tokenFor('supervisor@visitflow.test');

        // Missing required fields.
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/activities', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['entityId', 'segment', 'visitDate', 'salesName']);

        // Segment mismatch against entity master data.
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/activities', [
                'entityId' => 'ent-001', // B2G
                'segment' => 'B2B',
                'visitDate' => '2026-03-28',
                'salesName' => 'Andi Wijaya',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['segment']);

        // Valid creation.
        $created = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/activities', [
                'entityId' => 'ent-001',
                'segment' => 'B2G',
                'visitDate' => '2026-03-28',
                'salesName' => 'Andi Wijaya',
                'notes' => 'Kunjungan tindak lanjut proposal.',
            ]);

        $created->assertStatus(201)
            ->assertJsonPath('data.entityId', 'ent-001')
            ->assertJsonPath('data.segment', 'B2G')
            ->assertJsonPath('data.salesName', 'Andi Wijaya')
            ->assertJsonPath('data.status', 'NOT_VISITED');

        $activityId = $created->json('data.id');

        // Update status to VISITED.
        $this->withHeader('Authorization', "Bearer {$token}")
            ->patchJson("/api/activities/{$activityId}", [
                'status' => 'VISITED',
                'notes' => 'Selesai presentasi.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'VISITED')
            ->assertJsonPath('data.notes', 'Selesai presentasi.');

        $this->assertDatabaseHas('activities', [
            'id' => $activityId,
            'status' => 'VISITED',
            'sales_name' => 'Andi Wijaya',
        ]);
    }

    public function test_sales_role_cannot_manipulate_other_sales_records_via_url(): void
    {
        $andi = User::where('email', 'andi@visitflow.test')->firstOrFail();
        $siti = User::where('email', 'siti@visitflow.test')->firstOrFail();
        $andiToken = $this->tokenFor('andi@visitflow.test');

        // Attempting to filter by another sales name via URL still returns only Andi's records.
        $list = $this->withHeader('Authorization', "Bearer {$andiToken}")
            ->getJson('/api/activities?sales=Siti');

        $list->assertOk();
        foreach ($list->json('data') as $row) {
            $this->assertSame($andi->id, $row['createdBy']);
        }

        // Attempting to PATCH Siti's activity ID via URL must return 403 Forbidden.
        $sitiActivity = Activity::where('user_id', $siti->id)->firstOrFail();

        $this->withHeader('Authorization', "Bearer {$andiToken}")
            ->patchJson("/api/activities/{$sitiActivity->id}", [
                'status' => 'VISITED',
            ])
            ->assertStatus(403);
    }

    public function test_entities_endpoint_supports_type_disambiguation_deduplication_and_history_fallback(): void
    {
        $token = $this->tokenFor('supervisor@visitflow.test');

        // Add an exact duplicate (same name, type, segment) in master to verify deduplication.
        Entity::create([
            'id' => 'ent-dup-test',
            'name' => 'Kantor Layanan Melati',
            'type' => 'Instansi',
            'segment' => 'B2G',
            'region' => 'Bandung',
            'is_active' => true,
        ]);

        // Master search for "melati" in B2G: 2 distinct types (Instansi & Klinik), duplicate collapsed.
        $master = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/entities?segment=B2G&search=melati');

        $master->assertOk()
            ->assertJsonPath('meta.source', 'master')
            ->assertJsonCount(2, 'data');

        $labels = collect($master->json('data'))->pluck('displayLabel')->all();
        $this->assertContains('Kantor Layanan Melati (Instansi)', $labels);
        $this->assertContains('Kantor Layanan Melati (Klinik)', $labels);

        // Search for an entity only present in visit history triggers fallback.
        $fallback = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/entities?segment=B2G&search=Cibeunying');

        $fallback->assertOk()
            ->assertJsonPath('meta.source', 'history')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', 'hist-ent-001')
            ->assertJsonPath('data.0.name', 'Kecamatan Cibeunying Kidul');

        // Creating a new visit using the history-fallback entity ID works end-to-end.
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/activities', [
                'entityId' => 'hist-ent-001',
                'segment' => 'B2G',
                'visitDate' => '2026-03-30',
                'salesName' => 'Andi Wijaya',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.entityName', 'Kecamatan Cibeunying Kidul');
    }

    public function test_sales_role_is_blocked_from_supervisor_crud_endpoints(): void
    {
        $salesToken = $this->tokenFor('andi@visitflow.test');

        $this->withHeader('Authorization', "Bearer {$salesToken}")
            ->getJson('/api/entities/manage')
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$salesToken}")
            ->postJson('/api/entities', [
                'name' => 'Unauthorized Org',
                'type' => 'Instansi',
                'segment' => 'B2G',
                'region' => 'Bandung',
            ])
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$salesToken}")
            ->getJson('/api/sales/manage')
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$salesToken}")
            ->postJson('/api/sales', [
                'name' => 'Dewi Lestari',
                'email' => 'dewi@visitflow.test',
                'password' => 'password123',
            ])
            ->assertStatus(403);
    }

    public function test_supervisor_can_crud_entities(): void
    {
        $supervisorToken = $this->tokenFor('supervisor@visitflow.test');

        // Supervisor can list master entities.
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->getJson('/api/entities/manage')
            ->assertOk()
            ->assertJsonPath('meta.total', 10);

        // Supervisor can create a new entity.
        $created = $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->postJson('/api/entities', [
                'name' => 'Politeknik Cipta Karya',
                'type' => 'Kampus',
                'segment' => 'B2G',
                'region' => 'Bandung',
            ]);

        $created->assertStatus(201)
            ->assertJsonPath('data.name', 'Politeknik Cipta Karya')
            ->assertJsonPath('data.isActive', true);

        $entityId = $created->json('data.id');

        // Exact duplicate (name + type + segment) is rejected with 422.
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->postJson('/api/entities', [
                'name' => 'politeknik cipta karya',
                'type' => 'kampus',
                'segment' => 'B2G',
                'region' => 'Jakarta',
            ])
            ->assertStatus(422);

        // Supervisor can update entity.
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->patchJson("/api/entities/{$entityId}", [
                'name' => 'Politeknik Cipta Karya',
                'type' => 'Perguruan Tinggi',
                'segment' => 'B2G',
                'region' => 'Cimahi',
                'isActive' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.type', 'Perguruan Tinggi')
            ->assertJsonPath('data.isActive', false);

        // Supervisor can delete entity.
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->deleteJson("/api/entities/{$entityId}")
            ->assertOk();

        $this->assertDatabaseMissing('entities', ['id' => $entityId]);
    }

    public function test_supervisor_can_crud_sales_accounts(): void
    {
        $supervisorToken = $this->tokenFor('supervisor@visitflow.test');

        // Supervisor can create a new sales account.
        $created = $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->postJson('/api/sales', [
                'name' => 'Dewi Lestari',
                'email' => 'dewi@visitflow.test',
                'password' => 'secret123',
            ]);

        $created->assertStatus(201)
            ->assertJsonPath('data.name', 'Dewi Lestari')
            ->assertJsonPath('data.email', 'dewi@visitflow.test');

        $salesId = $created->json('data.id');

        // Supervisor can update sales account.
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->patchJson("/api/sales/{$salesId}", [
                'name' => 'Dewi Kartika',
                'email' => 'dewi.kartika@visitflow.test',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Dewi Kartika');

        // Supervisor can deactivate a sales account that has visit history (preserving history).
        $andi = User::where('email', 'andi@visitflow.test')->firstOrFail();
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->patchJson("/api/sales/{$andi->id}/status", [
                'isActive' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.isActive', false);

        // Deactivated sales account cannot log in.
        $this->postJson('/api/auth/login', [
            'email' => 'andi@visitflow.test',
            'password' => 'password123',
        ])->assertStatus(403);

        // Supervisor can reactivate the sales account.
        $this->withHeader('Authorization', "Bearer {$supervisorToken}")
            ->patchJson("/api/sales/{$andi->id}/status", [
                'isActive' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.isActive', true);
    }
}

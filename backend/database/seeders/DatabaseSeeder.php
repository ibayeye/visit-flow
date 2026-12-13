<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\Entity;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $supervisor = User::updateOrCreate(
            ['email' => 'supervisor@visitflow.test'],
            [
                'name' => 'Raka Pratama',
                'password' => Hash::make('password123'),
                'role' => User::ROLE_SUPERVISOR,
            ]
        );

        $salesAndi = User::updateOrCreate(
            ['email' => 'andi@visitflow.test'],
            [
                'name' => 'Andi Wijaya',
                'password' => Hash::make('password123'),
                'role' => User::ROLE_SALES,
            ]
        );

        $salesSiti = User::updateOrCreate(
            ['email' => 'siti@visitflow.test'],
            [
                'name' => 'Siti Rahmawati',
                'password' => Hash::make('password123'),
                'role' => User::ROLE_SALES,
            ]
        );

        $salesBudi = User::updateOrCreate(
            ['email' => 'budi@visitflow.test'],
            [
                'name' => 'Budi Santoso',
                'password' => Hash::make('password123'),
                'role' => User::ROLE_SALES,
            ]
        );

        // Master entities (fictitious data, including duplicate-name pairs distinguished by type).
        $entities = [
            [
                'id' => 'ent-001',
                'name' => 'Kantor Layanan Melati',
                'type' => 'Instansi',
                'segment' => Entity::SEGMENT_B2G,
                'region' => 'Bandung',
            ],
            [
                'id' => 'ent-002',
                'name' => 'Toko Sinar Jaya',
                'type' => 'Perusahaan',
                'segment' => Entity::SEGMENT_B2B,
                'region' => 'Jakarta',
            ],
            [
                'id' => 'ent-003',
                'name' => 'Kantor Layanan Melati',
                'type' => 'Klinik',
                'segment' => Entity::SEGMENT_B2G,
                'region' => 'Cimahi',
            ],
            [
                'id' => 'ent-004',
                'name' => 'Dinas Pendidikan Nusantara',
                'type' => 'Instansi',
                'segment' => Entity::SEGMENT_B2G,
                'region' => 'Bandung',
            ],
            [
                'id' => 'ent-005',
                'name' => 'RSUD Harapan Bangsa',
                'type' => 'Rumah Sakit',
                'segment' => Entity::SEGMENT_B2G,
                'region' => 'Semarang',
            ],
            [
                'id' => 'ent-006',
                'name' => 'Balai Pengujian Mutu Daerah',
                'type' => 'Instansi',
                'segment' => Entity::SEGMENT_B2G,
                'region' => 'Surabaya',
            ],
            [
                'id' => 'ent-007',
                'name' => 'PT Mitra Logistik Prima',
                'type' => 'Perusahaan',
                'segment' => Entity::SEGMENT_B2B,
                'region' => 'Jakarta',
            ],
            [
                'id' => 'ent-008',
                'name' => 'CV Karya Mandiri Sejahtera',
                'type' => 'Distributor',
                'segment' => Entity::SEGMENT_B2B,
                'region' => 'Bandung',
            ],
            [
                'id' => 'ent-009',
                'name' => 'Toko Sinar Jaya',
                'type' => 'Koperasi',
                'segment' => Entity::SEGMENT_B2B,
                'region' => 'Yogyakarta',
            ],
            [
                'id' => 'ent-010',
                'name' => 'PT Nusantara Agro Pangan',
                'type' => 'Perusahaan',
                'segment' => Entity::SEGMENT_B2B,
                'region' => 'Surabaya',
            ],
        ];

        foreach ($entities as $entity) {
            Entity::updateOrCreate(['id' => $entity['id']], [...$entity, 'is_active' => true]);
        }

        // Reset activities cleanly on re-seed to avoid duplicate demo rows.
        Activity::query()->delete();

        $activities = [
            [
                'user_id' => $salesAndi->id,
                'entity_id' => 'ent-001',
                'entity_name' => 'Kantor Layanan Melati',
                'entity_type' => 'Instansi',
                'region' => 'Bandung',
                'segment' => Entity::SEGMENT_B2G,
                'sales_name' => $salesAndi->name,
                'visit_date' => '2026-03-04',
                'status' => Activity::STATUS_VISITED,
                'notes' => 'Presentasi katalog pengadaan Q2 bersama tim administrasi.',
                'visited_at' => '2026-03-04 10:30:00',
            ],
            [
                'user_id' => $salesSiti->id,
                'entity_id' => 'ent-002',
                'entity_name' => 'Toko Sinar Jaya',
                'entity_type' => 'Perusahaan',
                'region' => 'Jakarta',
                'segment' => Entity::SEGMENT_B2B,
                'sales_name' => $salesSiti->name,
                'visit_date' => '2026-03-07',
                'status' => Activity::STATUS_VISITED,
                'notes' => 'Follow up repeat order paket distribusi bulan Maret.',
                'visited_at' => '2026-03-07 14:15:00',
            ],
            [
                'user_id' => $salesAndi->id,
                'entity_id' => 'ent-004',
                'entity_name' => 'Dinas Pendidikan Nusantara',
                'entity_type' => 'Instansi',
                'region' => 'Bandung',
                'segment' => Entity::SEGMENT_B2G,
                'sales_name' => $salesAndi->name,
                'visit_date' => '2026-03-10',
                'status' => Activity::STATUS_NOT_VISITED,
                'notes' => 'Jadwal konfirmasi kebutuhan sarana ruang rapat.',
                'visited_at' => null,
            ],
            [
                'user_id' => $salesBudi->id,
                'entity_id' => 'ent-007',
                'entity_name' => 'PT Mitra Logistik Prima',
                'entity_type' => 'Perusahaan',
                'region' => 'Jakarta',
                'segment' => Entity::SEGMENT_B2B,
                'sales_name' => $salesBudi->name,
                'visit_date' => '2026-03-12',
                'status' => Activity::STATUS_VISITED,
                'notes' => 'Negosiasi termin pembayaran 30 hari disetujui.',
                'visited_at' => '2026-03-12 11:00:00',
            ],
            [
                'user_id' => $salesSiti->id,
                'entity_id' => 'ent-005',
                'entity_name' => 'RSUD Harapan Bangsa',
                'entity_type' => 'Rumah Sakit',
                'region' => 'Semarang',
                'segment' => Entity::SEGMENT_B2G,
                'sales_name' => $salesSiti->name,
                'visit_date' => '2026-03-15',
                'status' => Activity::STATUS_NOT_VISITED,
                'notes' => 'Koordinasi dokumen spesifikasi teknis.',
                'visited_at' => null,
            ],
            [
                'user_id' => $salesAndi->id,
                'entity_id' => 'ent-008',
                'entity_name' => 'CV Karya Mandiri Sejahtera',
                'entity_type' => 'Distributor',
                'region' => 'Bandung',
                'segment' => Entity::SEGMENT_B2B,
                'sales_name' => $salesAndi->name,
                'visit_date' => '2026-03-18',
                'status' => Activity::STATUS_NOT_VISITED,
                'notes' => 'Penawaran stok bundling triwulan II.',
                'visited_at' => null,
            ],
            [
                'user_id' => $salesBudi->id,
                'entity_id' => 'ent-006',
                'entity_name' => 'Balai Pengujian Mutu Daerah',
                'entity_type' => 'Instansi',
                'region' => 'Surabaya',
                'segment' => Entity::SEGMENT_B2G,
                'sales_name' => $salesBudi->name,
                'visit_date' => '2026-03-21',
                'status' => Activity::STATUS_VISITED,
                'notes' => 'Verifikasi jadwal pengiriman tahap pertama.',
                'visited_at' => '2026-03-21 15:40:00',
            ],
            [
                'user_id' => $salesSiti->id,
                'entity_id' => 'ent-010',
                'entity_name' => 'PT Nusantara Agro Pangan',
                'entity_type' => 'Perusahaan',
                'region' => 'Surabaya',
                'segment' => Entity::SEGMENT_B2B,
                'sales_name' => $salesSiti->name,
                'visit_date' => '2026-03-25',
                'status' => Activity::STATUS_NOT_VISITED,
                'notes' => 'Demo sistem monitoring pengiriman.',
                'visited_at' => null,
            ],
            // History-only entities (not in master `entities` table) to demonstrate fallback behavior:
            [
                'user_id' => $supervisor->id,
                'entity_id' => 'hist-ent-001',
                'entity_name' => 'Kecamatan Cibeunying Kidul',
                'entity_type' => 'Instansi',
                'region' => 'Bandung',
                'segment' => Entity::SEGMENT_B2G,
                'sales_name' => $salesAndi->name,
                'visit_date' => '2026-02-19',
                'status' => Activity::STATUS_VISITED,
                'notes' => 'Kunjungan arsip periode sebelumnya (fallback riwayat).',
                'visited_at' => '2026-02-19 09:45:00',
            ],
            [
                'user_id' => $supervisor->id,
                'entity_id' => 'hist-ent-002',
                'entity_name' => 'UD Sumber Makmur Abadi',
                'entity_type' => 'Grosir',
                'region' => 'Bekasi',
                'segment' => Entity::SEGMENT_B2B,
                'sales_name' => $salesBudi->name,
                'visit_date' => '2026-02-24',
                'status' => Activity::STATUS_VISITED,
                'notes' => 'Kunjungan arsip pelanggan lama (fallback riwayat).',
                'visited_at' => '2026-02-24 13:20:00',
            ],
        ];

        foreach ($activities as $activity) {
            Activity::create($activity);
        }
    }
}

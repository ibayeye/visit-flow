<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activities', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('entity_id', 64)->index();
            $table->string('entity_name', 160)->index();
            $table->string('entity_type', 80);
            $table->string('region', 100);
            $table->string('segment', 10)->index(); // B2G | B2B
            $table->string('sales_name', 120)->index();
            $table->date('visit_date')->index();
            $table->string('status', 20)->default('NOT_VISITED')->index(); // NOT_VISITED | VISITED
            $table->text('notes')->nullable();
            $table->timestamp('visited_at')->nullable();
            $table->timestamps();

            $table->index(['segment', 'status', 'visit_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activities');
    }
};

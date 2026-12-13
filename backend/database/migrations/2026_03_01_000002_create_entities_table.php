<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('entities', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 160);
            $table->string('type', 80);
            $table->string('segment', 10)->index(); // B2G | B2B
            $table->string('region', 100);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();

            $table->index(['segment', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('entities');
    }
};

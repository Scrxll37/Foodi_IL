<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('driver_profiles')) {
            return;
        }
        Schema::table('driver_profiles', function (Blueprint $table) {
            if (! Schema::hasColumn('driver_profiles', 'vehicle_photo_path')) {
                $table->string('vehicle_photo_path')->nullable()->after('registration_card_path');
            }
        });
    }

    public function down(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            if (Schema::hasColumn('driver_profiles', 'vehicle_photo_path')) {
                $table->dropColumn('vehicle_photo_path');
            }
        });
    }
};

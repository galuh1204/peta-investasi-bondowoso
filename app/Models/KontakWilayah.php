<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class KontakWilayah extends Model
{
    protected $table = 'kontak_wilayah';

    protected $fillable = ['wilayah', 'nama', 'nomor'];
}

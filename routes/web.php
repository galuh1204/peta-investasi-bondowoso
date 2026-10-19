<?php

use App\Http\Controllers\PetaController;
use Illuminate\Support\Facades\Route;

Route::get('/', [PetaController::class, 'index'])->name('peta');
Route::get('/kontak', [PetaController::class, 'kontak'])->name('kontak');
Route::get('/layers', [PetaController::class, 'layers'])->name('layers');

<?php

namespace App\Http\Requests;

use App\Models\Activity;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateActivityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(Activity::STATUSES)],
            'salesName' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'status.required' => 'Status kunjungan wajib diisi.',
            'status.in' => 'Status kunjungan harus VISITED atau NOT_VISITED.',
            'salesName.required' => 'Nama sales tidak boleh kosong.',
            'salesName.min' => 'Nama sales minimal 2 karakter.',
            'notes.max' => 'Catatan maksimal 500 karakter.',
        ];
    }
}

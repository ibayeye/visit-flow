<?php

namespace App\Http\Requests;

use App\Models\Entity;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreActivityRequest extends FormRequest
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
            'entityId' => ['required', 'string', 'max:64'],
            'segment' => ['required', 'string', Rule::in(Entity::SEGMENTS)],
            'visitDate' => ['required', 'date_format:Y-m-d'],
            'salesName' => ['required', 'string', 'min:2', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'entityId.required' => 'Entitas kunjungan wajib dipilih.',
            'segment.required' => 'Segmen wajib dipilih.',
            'segment.in' => 'Segmen harus berupa B2G atau B2B.',
            'visitDate.required' => 'Tanggal kunjungan wajib diisi.',
            'visitDate.date_format' => 'Format tanggal kunjungan harus YYYY-MM-DD.',
            'salesName.required' => 'Nama sales wajib diisi.',
            'salesName.min' => 'Nama sales minimal 2 karakter.',
            'salesName.max' => 'Nama sales maksimal 120 karakter.',
            'notes.max' => 'Catatan maksimal 500 karakter.',
        ];
    }
}

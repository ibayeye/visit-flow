"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  ApiRequestError,
  createMasterEntity,
  deleteMasterEntity,
  fetchManageEntities,
  updateMasterEntity,
} from "@/lib/api";
import type { MasterEntity, Segment } from "@/types/visit";

interface EntitiesManagerProps {
  onUnauthorized: () => void;
  onNotify: (message: string) => void;
}

export function EntitiesManager({ onUnauthorized, onNotify }: EntitiesManagerProps) {
  const [segment, setSegment] = useState<"" | Segment>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [items, setItems] = useState<MasterEntity[]>([]);
  const [meta, setMeta] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterEntity | null>(null);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("");
  const [formSegment, setFormSegment] = useState<Segment>("B2G");
  const [formRegion, setFormRegion] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const res = await fetchManageEntities(
          { segment, search: debouncedSearch },
          controller.signal
        );
        setItems(res.data);
        setMeta(res.meta);
      } catch (err) {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        if (err instanceof ApiRequestError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : "Gagal memuat master entitas.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [segment, debouncedSearch, reloadTick, onUnauthorized]);

  function openCreate() {
    setEditing(null);
    setFormName("");
    setFormType("");
    setFormSegment("B2G");
    setFormRegion("");
    setFormActive(true);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(entity: MasterEntity) {
    setEditing(entity);
    setFormName(entity.name);
    setFormType(entity.type);
    setFormSegment(entity.segment);
    setFormRegion(entity.region);
    setFormActive(entity.isActive);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const localErrors: Record<string, string[]> = {};
    if (formName.trim().length < 2) localErrors.name = ["Nama entitas minimal 2 karakter."];
    if (formType.trim().length < 2) localErrors.type = ["Jenis entitas minimal 2 karakter."];
    if (formRegion.trim().length < 2) localErrors.region = ["Wilayah minimal 2 karakter."];

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Lengkapi seluruh kolom yang wajib diisi.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const payload = {
        name: formName.trim(),
        type: formType.trim(),
        segment: formSegment,
        region: formRegion.trim(),
        isActive: formActive,
      };

      if (editing) {
        const res = await updateMasterEntity(editing.id, payload);
        onNotify(res.message);
      } else {
        const res = await createMasterEntity(payload);
        onNotify(res.message);
      }
      setModalOpen(false);
      setReloadTick((t) => t + 1);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setFormError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setFormError("Gagal menyimpan data entitas.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(entity: MasterEntity) {
    if (
      !window.confirm(
        `Hapus "${entity.name} (${entity.type})" dari master data? Riwayat kunjungan sebelumnya tetap tersimpan.`
      )
    ) {
      return;
    }

    setDeletingId(entity.id);
    setError(null);
    try {
      const res = await deleteMasterEntity(entity.id);
      onNotify(res.message);
      setReloadTick((t) => t + 1);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : "Gagal menghapus entitas.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#171715]">
            Master Entitas
          </h1>
          <p className="mt-0.5 text-sm text-[#6b6b65]">
            Kelola daftar instansi B2G &amp; perusahaan B2B. Entitas nonaktif/terhapus tetap dapat muncul dari fallback riwayat kunjungan.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#171715] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2c2c28] sm:self-auto sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Tambah Entitas
        </button>
      </div>

      {/* Compact Stats + Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#e5e5e0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8a8a82]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, jenis, wilayah, atau ID..."
              className="w-full rounded-lg border border-[#dcdcd6] bg-[#fafaf8] py-2 pl-9 pr-3 text-sm text-[#171715] placeholder:text-[#9a9a92] focus:border-[#171715] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-[#dcdcd6] bg-[#fafaf8] p-0.5">
            {(["", "B2G", "B2B"] as const).map((seg) => (
              <button
                key={seg || "all"}
                type="button"
                onClick={() => setSegment(seg)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  segment === seg
                    ? "bg-[#171715] text-white"
                    : "text-[#52524e] hover:text-[#171715]"
                }`}
              >
                {seg || "Semua"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-[#6b6b65]">
          <span>
            Total: <strong className="text-[#171715]">{meta.total}</strong>
          </span>
          <span>·</span>
          <span>
            Aktif: <strong className="text-emerald-700">{meta.active}</strong>
          </span>
          {meta.inactive > 0 && (
            <>
              <span>·</span>
              <span>
                Nonaktif: <strong className="text-amber-700">{meta.inactive}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-sm text-red-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#e5e5e0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e5e5e0] bg-[#fafaf8] text-[11px] font-semibold uppercase tracking-wider text-[#6b6b65]">
                <th className="px-4 py-3 sm:px-5">ID</th>
                <th className="px-3 py-3">Nama Entitas</th>
                <th className="px-3 py-3">Jenis</th>
                <th className="px-3 py-3">Segmen</th>
                <th className="px-3 py-3">Wilayah</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efefea] text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-3.5 sm:px-5">
                      <div className="h-4 w-16 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-4 w-44 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-4 w-20 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-5 w-11 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-4 w-20 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-5 w-16 rounded-full bg-[#ededE8]" />
                    </td>
                    <td className="px-4 py-3.5 text-right sm:px-5">
                      <div className="ml-auto h-7 w-20 rounded bg-[#ededE8]" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <Building2 className="mx-auto mb-2.5 h-6 w-6 text-[#8a8a82]" />
                    <p className="text-sm font-medium text-[#171715]">
                      Tidak ada master entitas yang cocok
                    </p>
                    <p className="mt-0.5 text-xs text-[#6b6b65]">
                      Tambahkan entitas baru atau ubah kata kunci pencarian.
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((entity) => (
                  <tr key={entity.id} className="transition-colors hover:bg-[#fafaf8]">
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6b6b65] sm:px-5">
                      {entity.id}
                    </td>
                    <td className="px-3 py-3.5 font-medium text-[#171715]">
                      {entity.name}
                    </td>
                    <td className="px-3 py-3.5 text-[#3f3f3c]">{entity.type}</td>
                    <td className="px-3 py-3.5">
                      <span className="inline-flex rounded border border-[#dcdcd6] bg-[#f4f4f0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#2c2c28]">
                        {entity.segment}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-[#3f3f3c]">{entity.region}</td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium ${
                          entity.isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-[#dcdcd6] bg-[#f5f5f2] text-[#6b6b65]"
                        }`}
                      >
                        {entity.isActive ? "AKTIF" : "NONAKTIF"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right sm:px-5">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(entity)}
                          title="Ubah entitas"
                          className="rounded-lg border border-[#e5e5e0] bg-white p-1.5 text-[#52524e] hover:bg-[#f2f2ee] hover:text-[#171715]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === entity.id}
                          onClick={() => handleDelete(entity)}
                          title="Hapus entitas"
                          className="rounded-lg border border-[#e5e5e0] bg-white p-1.5 text-[#52524e] hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                        >
                          {deletingId === entity.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171715]/30 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[#e5e5e0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e5e5e0] px-5 py-4">
              <h2 className="text-base font-semibold tracking-tight text-[#171715]">
                {editing ? "Ubah Master Entitas" : "Tambah Master Entitas"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#6b6b65] hover:bg-[#f2f2ee] hover:text-[#171715]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 px-5 py-4" noValidate>
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                  Nama Entitas <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Dinas Kesehatan Kota"
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none"
                />
                {fieldErrors.name?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.name[0]}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                    Jenis Entitas <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    placeholder="Instansi / Perusahaan"
                    className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none"
                  />
                  {fieldErrors.type?.[0] && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.type[0]}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                    Segmen <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={formSegment}
                    onChange={(e) => setFormSegment(e.target.value as Segment)}
                    className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none"
                  >
                    <option value="B2G">B2G</option>
                    <option value="B2B">B2B</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                  Wilayah <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={formRegion}
                  onChange={(e) => setFormRegion(e.target.value)}
                  placeholder="Contoh: Bandung"
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none"
                />
                {fieldErrors.region?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.region[0]}</p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#3f3f3c]">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#dcdcd6] accent-[#171715]"
                />
                <span>Aktif di master data (tampil pada pilihan tambah kunjungan)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#dcdcd6] bg-white px-3.5 py-2 text-xs font-medium text-[#3f3f3c] hover:bg-[#f2f2ee]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171715] px-4 py-2 text-xs font-medium text-white hover:bg-[#2c2c28] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? "Simpan Perubahan" : "Tambah Entitas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

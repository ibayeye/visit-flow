"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  ApiRequestError,
  createSalesAccount,
  fetchManageSales,
  updateSalesAccount,
  updateSalesStatus,
} from "@/lib/api";
import type { SalesAccount } from "@/types/visit";

interface SalesManagerProps {
  onUnauthorized: () => void;
  onNotify: (message: string) => void;
  onChanged: () => void;
}

export function SalesManager({
  onUnauthorized,
  onNotify,
  onChanged,
}: SalesManagerProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [items, setItems] = useState<SalesAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SalesAccount | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [togglingId, setTogglingId] = useState<number | null>(null);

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
        const res = await fetchManageSales(
          { search: debouncedSearch },
          controller.signal
        );
        setItems(res.data);
      } catch (err) {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        if (err instanceof ApiRequestError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : "Gagal memuat daftar tim sales.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [debouncedSearch, reloadTick, onUnauthorized]);

  function openCreate() {
    setEditing(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormActive(true);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(account: SalesAccount) {
    setEditing(account);
    setFormName(account.name);
    setFormEmail(account.email);
    setFormPassword("");
    setFormActive(account.isActive);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const localErrors: Record<string, string[]> = {};
    if (formName.trim().length < 2) localErrors.name = ["Nama sales minimal 2 karakter."];
    if (!formEmail.trim() || !formEmail.includes("@")) {
      localErrors.email = ["Format email tidak valid."];
    }
    if (!editing && formPassword.length < 6) {
      localErrors.password = ["Password minimal 6 karakter."];
    }
    if (editing && formPassword.length > 0 && formPassword.length < 6) {
      localErrors.password = ["Password baru minimal 6 karakter."];
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Periksa kembali input akun sales.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      if (editing) {
        const res = await updateSalesAccount(editing.id, {
          name: formName.trim(),
          email: formEmail.trim(),
          password: formPassword || undefined,
          isActive: formActive,
        });
        onNotify(res.message);
      } else {
        const res = await createSalesAccount({
          name: formName.trim(),
          email: formEmail.trim(),
          password: formPassword,
        });
        onNotify(res.message);
      }
      setModalOpen(false);
      setReloadTick((t) => t + 1);
      onChanged();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setFormError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setFormError("Gagal menyimpan akun sales.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(account: SalesAccount) {
    const nextActive = !account.isActive;
    setTogglingId(account.id);
    setError(null);

    try {
      const res = await updateSalesStatus(account.id, nextActive);
      onNotify(res.message);
      setReloadTick((t) => t + 1);
      onChanged();
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(
        err instanceof Error ? err.message : "Gagal mengubah status akun sales."
      );
    } finally {
      setTogglingId(null);
    }
  }

  const activeCount = items.filter((i) => i.isActive).length;
  const inactiveCount = items.length - activeCount;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#171715]">
            Tim Sales
          </h1>
          <p className="mt-0.5 text-sm text-[#6b6b65]">
            Diurutkan berdasarkan total rencana dan realisasi terbanyak. Akun dapat dinonaktifkan tanpa menghapus riwayat kunjungan.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#171715] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2c2c28] sm:self-auto sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Tambah Sales
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-[#e5e5e0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8a8a82]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau email sales..."
            className="w-full rounded-lg border border-[#dcdcd6] bg-[#fafaf8] py-2 pl-9 pr-3 text-sm text-[#171715] placeholder:text-[#9a9a92] focus:border-[#171715] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-[#6b6b65]">
          <span>
            Total: <strong className="text-[#171715]">{items.length}</strong>
          </span>
          <span>·</span>
          <span>
            Aktif: <strong className="text-emerald-700">{activeCount}</strong>
          </span>
          {inactiveCount > 0 && (
            <>
              <span>·</span>
              <span>
                Nonaktif: <strong className="text-amber-700">{inactiveCount}</strong>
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
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e5e5e0] bg-[#fafaf8] text-[11px] font-semibold uppercase tracking-wider text-[#6b6b65]">
                <th className="px-4 py-3 sm:px-5">Nama Sales</th>
                <th className="px-3 py-3">Email Login</th>
                <th className="px-3 py-3">Total Rencana</th>
                <th className="px-3 py-3">Sudah Visited</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efefea] text-sm">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-3.5 sm:px-5">
                      <div className="h-4 w-36 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-4 w-44 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-4 w-10 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-4 w-10 rounded bg-[#ededE8]" />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="h-5 w-16 rounded-full bg-[#ededE8]" />
                    </td>
                    <td className="px-4 py-3.5 text-right sm:px-5">
                      <div className="ml-auto h-7 w-28 rounded bg-[#ededE8]" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Users className="mx-auto mb-2.5 h-6 w-6 text-[#8a8a82]" />
                    <p className="text-sm font-medium text-[#171715]">
                      Belum ada akun sales yang cocok
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((acc) => {
                  const isToggling = togglingId === acc.id;
                  return (
                    <tr
                      key={acc.id}
                      className={`transition-colors hover:bg-[#fafaf8] ${
                        acc.isActive ? "" : "opacity-75"
                      }`}
                    >
                      <td className="px-4 py-3.5 font-medium text-[#171715] sm:px-5">
                        {acc.name}
                      </td>
                      <td className="px-3 py-3.5 font-mono text-xs text-[#52524e]">
                        {acc.email}
                      </td>
                      <td className="px-3 py-3.5 font-mono text-xs tabular-nums text-[#3f3f3c]">
                        {acc.activitiesCount}
                      </td>
                      <td className="px-3 py-3.5 font-mono text-xs tabular-nums text-emerald-700">
                        {acc.visitedCount}
                      </td>
                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium ${
                            acc.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-[#dcdcd6] bg-[#f5f5f2] text-[#6b6b65]"
                          }`}
                        >
                          {acc.isActive ? "AKTIF" : "NONAKTIF"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right sm:px-5">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleStatus(acc)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                              acc.isActive
                                ? "border-[#dcdcd6] bg-white text-[#52524e] hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                                : "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
                            }`}
                          >
                            {isToggling ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Power className="h-3.5 w-3.5" />
                            )}
                            <span>{acc.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEdit(acc)}
                            title="Ubah data sales"
                            className="rounded-lg border border-[#e5e5e0] bg-white p-1.5 text-[#52524e] hover:bg-[#f2f2ee] hover:text-[#171715]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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
                {editing ? "Ubah Akun Sales" : "Tambah Akun Sales"}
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
                  Nama Lengkap <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Dewi Lestari"
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none"
                />
                {fieldErrors.name?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.name[0]}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                  Email Login <span className="text-red-600">*</span>
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="dewi@visitflow.test"
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none"
                />
                {fieldErrors.email?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.email[0]}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                  Password {!editing && <span className="text-red-600">*</span>}
                </label>
                <input
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={
                    editing
                      ? "Kosongkan jika tidak ingin mengubah password"
                      : "Minimal 6 karakter"
                  }
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none"
                />
                {fieldErrors.password?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.password[0]}</p>
                )}
              </div>

              {editing && (
                <label className="flex items-center gap-2 text-xs text-[#3f3f3c]">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="h-4 w-4 rounded border-[#dcdcd6] accent-[#171715]"
                  />
                  <span>Akun aktif (diizinkan login ke aplikasi)</span>
                </label>
              )}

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
                  {editing ? "Simpan Perubahan" : "Tambah Sales"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

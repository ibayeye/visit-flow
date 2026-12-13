"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  History,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { ApiRequestError, createActivity, fetchEntities } from "@/lib/api";
import { todayIsoDate } from "@/lib/format";
import type { Activity, AuthUser, EntityOption, Segment } from "@/types/visit";

interface AddVisitDrawerProps {
  open: boolean;
  user: AuthUser;
  salesOptions: string[];
  onClose: () => void;
  onCreated: (activity: Activity) => void;
  onUnauthorized: () => void;
}

export function AddVisitDrawer({
  open,
  user,
  salesOptions,
  onClose,
  onCreated,
  onUnauthorized,
}: AddVisitDrawerProps) {
  const [segment, setSegment] = useState<Segment>("B2G");
  const [entitySearch, setEntitySearch] = useState("");
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [entitySource, setEntitySource] = useState<"master" | "history" | "empty">("master");
  const [loadingEntities, setLoadingEntities] = useState(false);
  const [entitiesError, setEntitiesError] = useState<string | null>(null);

  const [selectedEntity, setSelectedEntity] = useState<EntityOption | null>(null);
  const [visitDate, setVisitDate] = useState(todayIsoDate());
  const [salesName, setSalesName] = useState(
    user.role === "sales" ? user.name : salesOptions[0] || user.name
  );
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Reset form defaults each time drawer opens.
  useEffect(() => {
    if (!open) return;
    setSegment("B2G");
    setEntitySearch("");
    setSelectedEntity(null);
    setVisitDate(todayIsoDate());
    setSalesName(user.role === "sales" ? user.name : salesOptions[0] || user.name);
    setNotes("");
    setFormError(null);
    setFieldErrors({});
  }, [open, user, salesOptions]);

  // Fetch entity choices from backend whenever segment or search changes.
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingEntities(true);
      setEntitiesError(null);
      try {
        const res = await fetchEntities(
          { segment, search: entitySearch },
          controller.signal
        );
        setEntities(res.data);
        setEntitySource(res.meta.source);
      } catch (err) {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        if (err instanceof ApiRequestError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setEntitiesError(
          err instanceof Error ? err.message : "Gagal memuat daftar entitas."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingEntities(false);
        }
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, segment, entitySearch, onUnauthorized]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const localErrors: Record<string, string[]> = {};
    if (!selectedEntity) {
      localErrors.entityId = ["Pilih satu entitas kunjungan terlebih dahulu."];
    }
    if (!visitDate) {
      localErrors.visitDate = ["Tanggal kunjungan wajib diisi."];
    }
    if (!salesName.trim() || salesName.trim().length < 2) {
      localErrors.salesName = ["Nama sales wajib diisi (minimal 2 karakter)."];
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Periksa kembali input yang masih kosong atau tidak valid.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await createActivity({
        entityId: selectedEntity!.id,
        segment,
        visitDate,
        salesName: salesName.trim(),
        notes: notes.trim() || undefined,
      });
      onCreated(res.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setFormError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setFormError("Gagal menyimpan rencana kunjungan. Silakan coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171715]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-visit-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#e5e5e0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-6 py-4">
          <div>
            <h2
              id="add-visit-title"
              className="text-base font-semibold tracking-tight text-[#171715]"
            >
              Tambah Rencana Kunjungan
            </h2>
            <p className="mt-0.5 text-xs text-[#6b6b65]">
              Pilih segmen dan entitas dari master data atau riwayat kunjungan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="rounded-lg p-1.5 text-[#6b6b65] transition-colors hover:bg-[#f2f2ee] hover:text-[#171715]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden" noValidate>
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            {/* Segment */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
                Segmen <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["B2G", "B2B"] as const).map((seg) => {
                  const active = segment === seg;
                  return (
                    <button
                      key={seg}
                      type="button"
                      onClick={() => {
                        setSegment(seg);
                        setSelectedEntity(null);
                      }}
                      className={`rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors ${
                        active
                          ? "border-[#171715] bg-[#171715] text-white"
                          : "border-[#dcdcd6] bg-white text-[#3f3f3c] hover:border-[#a8a8a0]"
                      }`}
                    >
                      <span>{seg}</span>
                      <span
                        className={`ml-2 text-[11px] font-normal ${
                          active ? "text-[#d4d4ce]" : "text-[#7a7a73]"
                        }`}
                      >
                        {seg === "B2G" ? "Instansi / Pemerintah" : "Perusahaan / Bisnis"}
                      </span>
                    </button>
                  );
                })}
              </div>
              {fieldErrors.segment?.[0] && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.segment[0]}</p>
              )}
            </div>

            {/* Entity Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="entity-search"
                  className="text-xs font-medium text-[#3f3f3c]"
                >
                  Entitas Tujuan <span className="text-red-600">*</span>
                </label>
                {selectedEntity && (
                  <span className="font-mono text-[11px] text-[#6b6b65]">
                    Terpilih: {selectedEntity.id}
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8a8a82]" />
                <input
                  id="entity-search"
                  type="text"
                  value={entitySearch}
                  onChange={(e) => setEntitySearch(e.target.value)}
                  placeholder={`Cari entitas ${segment} (contoh: Melati, Cibeunying)...`}
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white py-2 pl-9 pr-3 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                />
              </div>

              {entitySource === "history" && entities.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900">
                  <History className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span>
                    Tidak ditemukan di master data — menampilkan alternatif dari riwayat kunjungan.
                  </span>
                </div>
              )}

              <div className="mt-2 max-h-52 overflow-y-auto rounded-lg border border-[#e5e5e0] bg-[#fafaf8] divide-y divide-[#efefea]">
                {loadingEntities ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#6b6b65]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memuat daftar entitas...
                  </div>
                ) : entitiesError ? (
                  <div className="p-4 text-center text-xs text-red-700">
                    {entitiesError}
                  </div>
                ) : entities.length === 0 ? (
                  <div className="p-5 text-center text-xs text-[#6b6b65]">
                    Tidak ada entitas {segment} yang cocok dengan pencarian{" "}
                    {entitySearch ? `"${entitySearch}"` : ""}.
                  </div>
                ) : (
                  entities.map((entity) => {
                    const isSelected = selectedEntity?.id === entity.id;
                    return (
                      <button
                        key={entity.id}
                        type="button"
                        onClick={() => {
                          setSelectedEntity(entity);
                          setFieldErrors((prev) => ({ ...prev, entityId: [] }));
                        }}
                        className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors ${
                          isSelected
                            ? "bg-[#171715] text-white"
                            : "bg-white hover:bg-[#f5f5f2]"
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <Building2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isSelected ? "text-[#a3a39c]" : "text-[#8a8a82]"
                              }`}
                            />
                            <span className="truncate text-sm font-medium">
                              {entity.displayLabel}
                            </span>
                          </div>
                          <div
                            className={`mt-0.5 flex flex-wrap items-center gap-1.5 pl-5 text-[11px] ${
                              isSelected ? "text-[#d4d4ce]" : "text-[#6b6b65]"
                            }`}
                          >
                            <span>{entity.type}</span>
                            <span>·</span>
                            <span>{entity.region}</span>
                            {entity.source === "history" && (
                              <>
                                <span>·</span>
                                <span
                                  className={
                                    isSelected ? "text-amber-300" : "text-amber-700"
                                  }
                                >
                                  Riwayat
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                      </button>
                    );
                  })
                )}
              </div>

              {fieldErrors.entityId?.[0] && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.entityId[0]}</p>
              )}
            </div>

            {/* Date & Sales */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="visit-date"
                  className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
                >
                  Tanggal Kunjungan <span className="text-red-600">*</span>
                </label>
                <input
                  id="visit-date"
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 font-mono text-sm text-[#171715] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                />
                {fieldErrors.visitDate?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.visitDate[0]}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="sales-name"
                  className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
                >
                  Nama Sales <span className="text-red-600">*</span>
                </label>
                <input
                  id="sales-name"
                  type="text"
                  list="visitflow-sales-list"
                  value={salesName}
                  disabled={user.role === "sales"}
                  onChange={(e) => setSalesName(e.target.value)}
                  placeholder="Nama petugas lapangan"
                  className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10 disabled:bg-[#f5f5f2] disabled:text-[#6b6b65]"
                />
                <datalist id="visitflow-sales-list">
                  {salesOptions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                {fieldErrors.salesName?.[0] && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.salesName[0]}</p>
                )}
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="visit-notes"
                className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
              >
                Catatan Rencana{" "}
                <span className="font-normal text-[#8a8a82]">(opsional)</span>
              </label>
              <textarea
                id="visit-notes"
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Agenda kunjungan, PIC yang ditemui, atau kebutuhan presentasi..."
                className="w-full resize-none rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#e5e5e0] bg-[#fafaf8] px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#dcdcd6] bg-white px-4 py-2 text-sm font-medium text-[#3f3f3c] transition-colors hover:bg-[#f2f2ee]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#171715] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2c2c28] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Rencana
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

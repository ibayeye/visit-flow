"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Loader2, X } from "lucide-react";
import { ApiRequestError, updateActivityStatus } from "@/lib/api";
import { formatVisitDate } from "@/lib/format";
import type { Activity, AuthUser, VisitStatus } from "@/types/visit";

interface RecordVisitModalProps {
  activity: Activity | null;
  user: AuthUser;
  salesOptions: string[];
  onClose: () => void;
  onUpdated: (activity: Activity) => void;
  onUnauthorized: () => void;
}

export function RecordVisitModal({
  activity,
  user,
  salesOptions,
  onClose,
  onUpdated,
  onUnauthorized,
}: RecordVisitModalProps) {
  const [status, setStatus] = useState<VisitStatus>("VISITED");
  const [salesName, setSalesName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activity) return;
    setStatus(activity.status);
    setSalesName(activity.salesName);
    setNotes(activity.notes ?? "");
    setError(null);
  }, [activity]);

  if (!activity) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activity) return;
    setError(null);

    if (user.role === "supervisor" && salesName.trim().length < 2) {
      setError("Nama sales minimal 2 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await updateActivityStatus(activity.id, {
        status,
        salesName: user.role === "supervisor" ? salesName.trim() : undefined,
        notes: notes.trim() || null,
      });
      onUpdated(res.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(err.message);
      } else {
        setError("Gagal memperbarui hasil kunjungan.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171715]/30 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-visit-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#e5e5e0] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#e5e5e0] px-5 py-4">
          <div className="pr-4">
            <h2
              id="record-visit-title"
              className="text-base font-semibold tracking-tight text-[#171715]"
            >
              Catat Hasil Kunjungan
            </h2>
            <p className="mt-0.5 text-xs text-[#6b6b65]">
              {activity.entityName} · {activity.entityType} ({activity.region}) ·{" "}
              <span className="font-mono">{formatVisitDate(activity.visitDate)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1 text-[#6b6b65] hover:bg-[#f2f2ee] hover:text-[#171715]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#3f3f3c]">
              Status Kunjungan
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus("VISITED")}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                  status === "VISITED"
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : "border-[#dcdcd6] bg-white text-[#52524e] hover:border-[#a8a8a0]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                VISITED
              </button>
              <button
                type="button"
                onClick={() => setStatus("NOT_VISITED")}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                  status === "NOT_VISITED"
                    ? "border-amber-700 bg-amber-50 text-amber-900"
                    : "border-[#dcdcd6] bg-white text-[#52524e] hover:border-[#a8a8a0]"
                }`}
              >
                <Clock className="h-4 w-4" />
                NOT_VISITED
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="record-sales"
              className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
            >
              Nama Sales
            </label>
            <input
              id="record-sales"
              type="text"
              list="record-sales-list"
              value={salesName}
              disabled={user.role === "sales"}
              onChange={(e) => setSalesName(e.target.value)}
              className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10 disabled:bg-[#f5f5f2] disabled:text-[#6b6b65]"
            />
            <datalist id="record-sales-list">
              {salesOptions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="record-notes"
              className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
            >
              Catatan Hasil Kunjungan
            </label>
            <textarea
              id="record-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ringkasan hasil pertemuan, tindak lanjut, atau kendala di lapangan..."
              className="w-full resize-none rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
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
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

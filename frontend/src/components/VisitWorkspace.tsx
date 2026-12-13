"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileEdit,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  User as UserIcon,
  Users,
} from "lucide-react";
import { AddVisitDrawer } from "@/components/AddVisitDrawer";
import { BrandMark } from "@/components/BrandMark";
import { EntitiesManager } from "@/components/EntitiesManager";
import { RecordVisitModal } from "@/components/RecordVisitModal";
import { SalesManager } from "@/components/SalesManager";
import {
  ApiRequestError,
  clearStoredSession,
  fetchActivities,
  fetchMe,
  fetchSalesOptions,
  getStoredToken,
  getStoredUser,
  logout,
  updateActivityStatus,
} from "@/lib/api";
import { formatVisitDate } from "@/lib/format";
import type {
  Activity,
  ActivityFilters,
  ActivitySummary,
  AuthUser,
  Segment,
  VisitStatus,
} from "@/types/visit";

const INITIAL_FILTERS: ActivityFilters = {
  segment: "",
  status: "",
  from: "",
  to: "",
  search: "",
  sales: "",
};

export function VisitWorkspace() {
  const router = useRouter();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [filters, setFilters] = useState<ActivityFilters>(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [activities, setActivities] = useState<Activity[]>([]);
  const [summary, setSummary] = useState<ActivitySummary>({
    total: 0,
    visited: 0,
    notVisited: 0,
  });
  const [salesOptions, setSalesOptions] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"visits" | "entities" | "sales">("visits");

  const handleUnauthorized = useCallback(() => {
    clearStoredSession();
    router.replace("/login");
  }, [router]);

  // Verify JWT session on mount.
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    const cached = getStoredUser();
    if (cached) {
      setUser(cached);
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetchMe();
        if (!cancelled) {
          setUser(res.user);
          setAuthChecking(false);
        }
      } catch {
        if (!cancelled) {
          handleUnauthorized();
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, handleUnauthorized]);

  // Load distinct sales names for filters & form suggestions.
  const loadSales = useCallback(async () => {
    try {
      const res = await fetchSalesOptions();
      setSalesOptions(res.data);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        handleUnauthorized();
      }
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    if (!authChecking && user) {
      void loadSales();
    }
  }, [authChecking, user, loadSales]);

  // Debounce free-text search input.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  // Auto-dismiss subtle toast notice.
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dateRangeInvalid =
    Boolean(filters.from) && Boolean(filters.to) && filters.to < filters.from;

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.segment) count++;
    if (filters.status) count++;
    if (filters.from) count++;
    if (filters.to) count++;
    if (filters.search.trim()) count++;
    if (filters.sales) count++;
    return count;
  }, [filters]);

  // Fetch filtered activities directly from Laravel backend.
  useEffect(() => {
    if (authChecking || !user) return;
    if (dateRangeInvalid) {
      setError("Tanggal akhir tidak boleh lebih awal dari tanggal mulai.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const activeFilters: ActivityFilters = {
      ...filters,
      search: debouncedSearch,
    };

    (async () => {
      try {
        const res = await fetchActivities(activeFilters, controller.signal);
        setActivities(res.data);
        setSummary(res.summary);
      } catch (err) {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        if (err instanceof ApiRequestError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar rencana kunjungan."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [
    authChecking,
    user,
    filters.segment,
    filters.status,
    filters.from,
    filters.to,
    filters.sales,
    debouncedSearch,
    dateRangeInvalid,
    reloadTick,
    handleUnauthorized,
  ]);

  async function handleQuickToggleStatus(activity: Activity) {
    const nextStatus: VisitStatus =
      activity.status === "VISITED" ? "NOT_VISITED" : "VISITED";
    setTogglingId(activity.id);
    setError(null);

    try {
      await updateActivityStatus(activity.id, { status: nextStatus });
      setToast(
        nextStatus === "VISITED"
          ? `${activity.entityName} ditandai sudah dikunjungi.`
          : `${activity.entityName} dikembalikan ke status belum dikunjungi.`
      );
      setReloadTick((t) => t + 1);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status kunjungan."
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    setDebouncedSearch("");
    setError(null);
  }

  const completionPct =
    summary.total > 0 ? Math.round((summary.visited / summary.total) * 100) : 0;

  if (authChecking || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f7f5]">
        <div className="flex items-center gap-2.5 text-sm text-[#6b6b65]">
          <Loader2 className="h-4 w-4 animate-spin text-[#171715]" />
          <span>Memverifikasi sesi...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#171715]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e5e5e0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark className="h-6 w-6" />
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-tight text-[#171715]">
                Visit Flow
              </span>
              <span className="hidden text-xs text-[#8a8a82] md:inline">
                Manajemen Kunjungan Lapangan
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-[#e5e5e0] bg-[#fafaf8] px-2.5 py-1.5 sm:flex">
              <UserIcon className="h-3.5 w-3.5 text-[#6b6b65]" />
              <span className="text-xs font-medium text-[#171715]">
                {user.name}
              </span>
              <span className="rounded bg-[#ededE8] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#52524e]">
                {user.role}
              </span>
            </div>

            {activeTab === "visits" && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171715] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2c2c28] sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Rencana Kunjungan</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e5e0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52524e] transition-colors hover:bg-[#f2f2ee] hover:text-[#171715] sm:py-2"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Supervisor Sub-Navigation Tabs */}
        {user.role === "supervisor" && (
          <div className="border-t border-[#efefea] bg-white">
            <nav
              aria-label="Navigasi workspace"
              className="mx-auto flex max-w-7xl items-center gap-1 px-4 sm:px-6"
            >
              {(
                [
                  { id: "visits", label: "Kunjungan", icon: ClipboardList },
                  { id: "entities", label: "Master Entitas", icon: Building2 },
                  { id: "sales", label: "Tim Sales", icon: Users },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === "visits") {
                        setReloadTick((t) => t + 1);
                        void loadSales();
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:text-sm ${
                      active
                        ? "border-[#171715] text-[#171715]"
                        : "border-transparent text-[#6b6b65] hover:text-[#171715]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-7">
        {toast && activeTab !== "visits" && (
          <div
            role="status"
            className="mb-4 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900"
          >
            <Check className="h-3.5 w-3.5 text-emerald-700" />
            <span>{toast}</span>
          </div>
        )}

        {activeTab === "entities" && user.role === "supervisor" ? (
          <EntitiesManager
            onUnauthorized={handleUnauthorized}
            onNotify={(msg) => setToast(msg)}
          />
        ) : activeTab === "sales" && user.role === "supervisor" ? (
          <SalesManager
            onUnauthorized={handleUnauthorized}
            onNotify={(msg) => setToast(msg)}
            onChanged={() => {
              void loadSales();
              setReloadTick((t) => t + 1);
            }}
          />
        ) : (
          <>
        {/* Page Heading + Toast */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#171715]">
              Rencana &amp; Realisasi Kunjungan
            </h1>
            <p className="mt-0.5 text-sm text-[#6b6b65]">
              {user.role === "supervisor"
                ? "Menampilkan seluruh jadwal kunjungan tim lapangan berdasarkan filter aktif."
                : `Menampilkan jadwal kunjungan yang ditugaskan untuk ${user.name}.`}
            </p>
          </div>

          {toast && (
            <div
              role="status"
              className="inline-flex items-center gap-2 self-start rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 sm:self-auto"
            >
              <Check className="h-3.5 w-3.5 text-emerald-700" />
              <span>{toast}</span>
            </div>
          )}
        </div>

        {/* Summary Strip (Strictly Consistent with Filtered Data) */}
        <section
          aria-label="Ringkasan kunjungan"
          className="mb-5 grid grid-cols-2 divide-y divide-[#e5e5e0] overflow-hidden rounded-xl border border-[#e5e5e0] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <div className="px-4 py-3.5 sm:px-5">
            <span className="text-xs font-medium text-[#6b6b65]">
              Total Rencana
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#171715]">
                {loading ? "—" : summary.total}
              </span>
              <span className="text-[11px] text-[#8a8a82]">kunjungan</span>
            </div>
          </div>

          <div className="border-l border-[#e5e5e0] px-4 py-3.5 sm:border-l-0 sm:px-5">
            <span className="text-xs font-medium text-[#6b6b65]">
              Sudah Dikunjungi
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                {loading ? "—" : summary.visited}
              </span>
              <span className="font-mono text-[11px] text-emerald-700/80">
                VISITED
              </span>
            </div>
          </div>

          <div className="px-4 py-3.5 sm:px-5">
            <span className="text-xs font-medium text-[#6b6b65]">
              Belum Dikunjungi
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-amber-700">
                {loading ? "—" : summary.notVisited}
              </span>
              <span className="font-mono text-[11px] text-amber-700/80">
                NOT_VISITED
              </span>
            </div>
          </div>

          <div className="border-l border-[#e5e5e0] px-4 py-3.5 sm:border-l-0 sm:px-5">
            <span className="text-xs font-medium text-[#6b6b65]">
              Realisasi
            </span>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#171715]">
                {loading ? "—" : `${completionPct}%`}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#efefea]">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${loading ? 0 : completionPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Unified Filter Bar */}
        <section
          aria-label="Filter rencana kunjungan"
          className="mb-4 rounded-xl border border-[#e5e5e0] bg-white p-3.5 sm:p-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Search + Segment Toggle */}
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8a8a82]" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, search: e.target.value }))
                  }
                  placeholder="Cari nama entitas, wilayah, atau sales..."
                  aria-label="Cari berdasarkan nama entitas"
                  className="w-full rounded-lg border border-[#dcdcd6] bg-[#fafaf8] py-2 pl-9 pr-3 text-sm text-[#171715] placeholder:text-[#9a9a92] focus:border-[#171715] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                />
              </div>

              <div
                role="group"
                aria-label="Filter segmen"
                className="inline-flex rounded-lg border border-[#dcdcd6] bg-[#fafaf8] p-0.5"
              >
                {(
                  [
                    { value: "", label: "Semua" },
                    { value: "B2G", label: "B2G" },
                    { value: "B2B", label: "B2B" },
                  ] as { value: "" | Segment; label: string }[]
                ).map((item) => {
                  const active = filters.segment === item.value;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        setFilters((f) => ({ ...f, segment: item.value }))
                      }
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#171715] text-white"
                          : "text-[#52524e] hover:text-[#171715]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Status, Sales, Date Range, Reset */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter status kunjungan"
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    status: e.target.value as "" | VisitStatus,
                  }))
                }
                className="rounded-lg border border-[#dcdcd6] bg-white px-2.5 py-2 text-xs font-medium text-[#171715] focus:border-[#171715] focus:outline-none"
              >
                <option value="">Semua Status</option>
                <option value="NOT_VISITED">NOT_VISITED</option>
                <option value="VISITED">VISITED</option>
              </select>

              {user.role === "supervisor" && (
                <select
                  aria-label="Filter nama sales"
                  value={filters.sales}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, sales: e.target.value }))
                  }
                  className="rounded-lg border border-[#dcdcd6] bg-white px-2.5 py-2 text-xs font-medium text-[#171715] focus:border-[#171715] focus:outline-none"
                >
                  <option value="">Semua Sales</option>
                  {salesOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center gap-1.5 rounded-lg border border-[#dcdcd6] bg-white px-2.5 py-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#8a8a82]" />
                <input
                  type="date"
                  aria-label="Tanggal mulai"
                  value={filters.from}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, from: e.target.value }))
                  }
                  className="bg-transparent font-mono text-xs text-[#171715] focus:outline-none"
                />
                <span className="text-xs text-[#a1a19a]">—</span>
                <input
                  type="date"
                  aria-label="Tanggal akhir"
                  value={filters.to}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, to: e.target.value }))
                  }
                  className="bg-transparent font-mono text-xs text-[#171715] focus:outline-none"
                />
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dcdcd6] bg-[#fafaf8] px-2.5 py-2 text-xs font-medium text-[#52524e] transition-colors hover:bg-[#efefea] hover:text-[#171715]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset ({activeFilterCount})</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Error Banner */}
        {error && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
            {!dateRangeInvalid && (
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </button>
            )}
          </div>
        )}

        {/* Main Data Table */}
        <section className="overflow-hidden rounded-xl border border-[#e5e5e0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#e5e5e0] bg-[#fafaf8] text-[11px] font-semibold uppercase tracking-wider text-[#6b6b65]">
                  <th className="px-4 py-3 sm:px-5">Entitas</th>
                  <th className="px-3 py-3">Segmen</th>
                  <th className="px-3 py-3">Wilayah</th>
                  <th className="px-3 py-3">Sales</th>
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#efefea] text-sm">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-4 py-4 sm:px-5">
                        <div className="h-4 w-48 rounded bg-[#ededE8]" />
                        <div className="mt-1.5 h-3 w-28 rounded bg-[#f4f4f0]" />
                      </td>
                      <td className="px-3 py-4">
                        <div className="h-5 w-11 rounded bg-[#ededE8]" />
                      </td>
                      <td className="px-3 py-4">
                        <div className="h-4 w-20 rounded bg-[#ededE8]" />
                      </td>
                      <td className="px-3 py-4">
                        <div className="h-4 w-28 rounded bg-[#ededE8]" />
                      </td>
                      <td className="px-3 py-4">
                        <div className="h-4 w-24 rounded bg-[#ededE8]" />
                      </td>
                      <td className="px-3 py-4">
                        <div className="h-5 w-24 rounded-full bg-[#ededE8]" />
                      </td>
                      <td className="px-4 py-4 text-right sm:px-5">
                        <div className="ml-auto h-7 w-28 rounded bg-[#ededE8]" />
                      </td>
                    </tr>
                  ))
                ) : activities.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#fafaf8]">
                          <ClipboardList className="h-5 w-5 text-[#8a8a82]" />
                        </div>
                        <h3 className="text-sm font-semibold text-[#171715]">
                          {activeFilterCount > 0
                            ? "Tidak ada rencana kunjungan yang cocok"
                            : "Belum ada rencana kunjungan"}
                        </h3>
                        <p className="mt-1 text-xs text-[#6b6b65]">
                          {activeFilterCount > 0
                            ? "Coba ubah kata kunci pencarian, rentang tanggal, atau reset filter yang sedang aktif."
                            : "Mulai dengan menambahkan rencana kunjungan lapangan pertama Anda."}
                        </p>
                        <div className="mt-4 flex items-center gap-2">
                          {activeFilterCount > 0 ? (
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcdcd6] bg-white px-3.5 py-2 text-xs font-medium text-[#171715] hover:bg-[#f5f5f2]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reset Filter
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDrawerOpen(true)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171715] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2c2c28]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Tambah Rencana
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  activities.map((activity) => {
                    const isVisited = activity.status === "VISITED";
                    const isToggling = togglingId === activity.id;

                    return (
                      <tr
                        key={activity.id}
                        className="transition-colors hover:bg-[#fafaf8]"
                      >
                        <td className="px-4 py-3.5 sm:px-5">
                          <div className="font-medium text-[#171715]">
                            {activity.entityName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#7a7a73]">
                            <span>{activity.entityType}</span>
                            {activity.notes && (
                              <>
                                <span>·</span>
                                <span
                                  className="max-w-[260px] truncate text-[#6b6b65]"
                                  title={activity.notes}
                                >
                                  {activity.notes}
                                </span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          <span
                            className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                              activity.segment === "B2G"
                                ? "border-[#dcdcd6] bg-[#f4f4f0] text-[#2c2c28]"
                                : "border-[#dcdcd6] bg-white text-[#52524e]"
                            }`}
                          >
                            {activity.segment}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 text-sm text-[#3f3f3c]">
                          {activity.region}
                        </td>

                        <td className="px-3 py-3.5 text-sm text-[#3f3f3c]">
                          {activity.salesName}
                        </td>

                        <td className="px-3 py-3.5 font-mono text-xs tabular-nums text-[#3f3f3c]">
                          {formatVisitDate(activity.visitDate)}
                        </td>

                        <td className="px-3 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                              isVisited
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {isVisited ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-600" />
                            )}
                            {activity.status}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right sm:px-5">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => handleQuickToggleStatus(activity)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                                isVisited
                                  ? "border-[#dcdcd6] bg-white text-[#52524e] hover:bg-[#f2f2ee] hover:text-[#171715]"
                                  : "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
                              }`}
                            >
                              {isToggling ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : isVisited ? (
                                <Clock className="h-3.5 w-3.5" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isVisited ? "Set Belum" : "Tandai Visited"}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingActivity(activity)}
                              title="Catat hasil & catatan kunjungan"
                              className="inline-flex items-center justify-center rounded-lg border border-[#e5e5e0] bg-white p-1.5 text-[#6b6b65] transition-colors hover:bg-[#f2f2ee] hover:text-[#171715]"
                            >
                              <FileEdit className="h-3.5 w-3.5" />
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
        </section>
          </>
        )}
      </main>

      <AddVisitDrawer
        open={drawerOpen}
        user={user}
        salesOptions={salesOptions}
        onClose={() => setDrawerOpen(false)}
        onCreated={(created) => {
          setToast(`Rencana kunjungan ke ${created.entityName} berhasil ditambahkan.`);
          setReloadTick((t) => t + 1);
          void loadSales();
        }}
        onUnauthorized={handleUnauthorized}
      />

      <RecordVisitModal
        activity={editingActivity}
        user={user}
        salesOptions={salesOptions}
        onClose={() => setEditingActivity(null)}
        onUpdated={(updated) => {
          setToast(`Hasil kunjungan ${updated.entityName} berhasil diperbarui.`);
          setReloadTick((t) => t + 1);
          void loadSales();
        }}
        onUnauthorized={handleUnauthorized}
      />
    </div>
  );
}

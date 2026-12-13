"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { ApiRequestError, getStoredToken, login } from "@/lib/api";

const DEMO_ACCOUNTS = [
  {
    label: "Supervisor",
    name: "Raka Pratama",
    email: "supervisor@visitflow.test",
    password: "password123",
    scope: "Lihat & kelola seluruh rencana tim sales",
  },
  {
    label: "Sales",
    name: "Andi Wijaya",
    email: "andi@visitflow.test",
    password: "password123",
    scope: "Akses terbatas pada kunjungan milik sendiri",
  },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("supervisor@visitflow.test");
  const [password, setPassword] = useState("password123");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getStoredToken()) {
      router.replace("/");
    }
  }, [router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError("Terjadi kesalahan saat masuk. Silakan coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col justify-between bg-[#f7f7f5] px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-[420px] my-auto">
        <div className="mb-7 flex items-center gap-2.5">
          <BrandMark className="h-7 w-7" />
          <div className="leading-none">
            <span className="text-[15px] font-semibold tracking-tight text-[#171715]">
              Visit Flow
            </span>
            <span className="ml-2 rounded border border-[#e5e5e0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#6b6b65]">
              Field Ops
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#e5e5e0] bg-white p-6 shadow-[0_1px_2px_rgba(23,23,21,0.04)] sm:p-7">
          <div className="mb-6">
            <h1 className="text-lg font-semibold tracking-tight text-[#171715]">
              Masuk ke Workspace
            </h1>
            <p className="mt-1 text-sm text-[#6b6b65]">
              Kelola rencana kunjungan lapangan, filter data, dan catat realisasi tim.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@visitflow.test"
                className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-[#3f3f3c]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm text-[#171715] placeholder:text-[#a1a19a] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#171715] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2c2c28] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Masuk
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[#efefea] pt-5">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-[#52524e]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#6b6b65]" />
              <span>Akun Demo (JWT Auth)</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const isSelected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                      setError(null);
                    }}
                    className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? "border-[#171715] bg-[#fafaf8]"
                        : "border-[#e5e5e0] bg-white hover:border-[#c8c8c0]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-semibold text-[#171715]">
                        {acc.name}
                      </span>
                      <span className="rounded bg-[#f0f0ec] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#52524e]">
                        {acc.label}
                      </span>
                    </div>
                    <span className="mt-0.5 font-mono text-[11px] text-[#6b6b65]">
                      {acc.email} · {acc.password}
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#7a7a73]">
                      {acc.scope}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <footer className="mx-auto mt-8 text-center text-xs text-[#8a8a82]">
        Visit Flow Prototype · Semua endpoint API diproteksi autentikasi JWT
      </footer>
    </main>
  );
}

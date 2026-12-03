"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { UserRole } from "@/lib/auth-types";
import { Stethoscope, User, AlertCircle, ShieldCheck, ArrowRight, KeyRound, Sparkles } from "lucide-react";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const roleParam = searchParams.get("role");
  const initialRole: UserRole = roleParam === "doctor" ? "doctor" : "patient";

  const [role, setRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(initialRole === "doctor" ? "dr.patel@mediscan.ai" : "anil.kumar@example.com");
  const [password, setPassword] = useState(initialRole === "doctor" ? "Doctor@123" : "Patient@123");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (roleParam === "doctor") {
      setRole("doctor");
      setEmail("dr.patel@mediscan.ai");
      setPassword("Doctor@123");
    } else if (roleParam === "patient") {
      setRole("patient");
      setEmail("anil.kumar@example.com");
      setPassword("Patient@123");
    }
  }, [roleParam]);

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    setError(null);
    if (newRole === "patient") {
      setEmail("anil.kumar@example.com");
      setPassword("Patient@123");
    } else {
      setEmail("dr.patel@mediscan.ai");
      setPassword("Doctor@123");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await login(role, email, password);
      router.push(role === "patient" ? "/dashboard" : "/doctor");
    } catch (err: unknown) {
      setError((err as { message?: string })?.message || "Login failed. Please verify your email and password.");
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    if (role === "doctor") {
      setEmail("dr.patel@mediscan.ai");
      setPassword("Doctor@123");
    } else {
      setEmail("anil.kumar@example.com");
      setPassword("Patient@123");
    }
    setError(null);
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4 md:p-8 bg-slate-100">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Header Banner */}
        <div className={`p-8 text-center text-white ${role === "doctor" ? "bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800" : "bg-gradient-to-r from-blue-600 via-sky-600 to-blue-700"}`}>
          <div className="inline-flex p-3 rounded-2xl bg-white/15 backdrop-blur-md mb-3 shadow-inner">
            {role === "doctor" ? (
              <Stethoscope className="w-10 h-10 text-white" />
            ) : (
              <User className="w-10 h-10 text-white" />
            )}
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white mb-2">
            {role === "doctor" ? "Doctor & Clinic Portal" : "Patient Portal"}
          </h1>
          <p className="text-blue-100 text-sm max-w-sm mx-auto">
            {role === "doctor"
              ? "Clinical prescription review, OCR auditing, and doctor verification"
              : "Upload prescriptions, schedule medication reminders, and explore generic alternatives"}
          </p>
        </div>

        {/* Portal Switcher Tabs */}
        <div className="p-6 md:p-8 space-y-6">
          <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 gap-1.5">
            <button
              type="button"
              onClick={() => handleRoleChange("patient")}
              className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                role === "patient"
                  ? "bg-white text-blue-700 shadow-md border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              <User className="w-4 h-4" /> Patient Login
            </button>
            <button
              type="button"
              onClick={() => handleRoleChange("doctor")}
              className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                role === "doctor"
                  ? "bg-white text-blue-700 shadow-md border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              <Stethoscope className="w-4 h-4" /> Doctor Login
            </button>
          </div>

          {error && (
            <div className="p-4 bg-red-50 border-2 border-red-200 text-red-800 rounded-2xl text-sm flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="email" className="block text-sm font-bold text-slate-800">
                {role === "doctor" ? "Doctor Professional Email" : "Patient Email Address"}
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full h-12 px-4 rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 text-base font-medium placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100 transition-all"
                placeholder={role === "doctor" ? "dr.patel@mediscan.ai" : "anil.kumar@example.com"}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-bold text-slate-800">
                  Password
                </label>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Fill Demo Credentials
                </button>
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full h-12 px-4 rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 text-base font-medium placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100 transition-all"
                placeholder="••••••••"
              />
            </div>

            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 flex items-center justify-between text-xs text-blue-900">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  Demo: <strong>{role === "doctor" ? "dr.patel@mediscan.ai" : "anil.kumar@example.com"}</strong> / <strong>{role === "doctor" ? "Doctor@123" : "Patient@123"}</strong>
                </span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full h-13 text-base font-bold text-white rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer ${
                role === "doctor"
                  ? "bg-blue-700 hover:bg-blue-800 shadow-blue-700/20"
                  : "bg-blue-600 hover:bg-blue-700 shadow-blue-600/20"
              }`}
            >
              {isLoading ? (
                <span>Signing in to {role === "doctor" ? "Doctor Portal" : "Patient Portal"}...</span>
              ) : (
                <>
                  <span>Sign In as {role === "doctor" ? "Doctor" : "Patient"}</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {role === "doctor" && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Medical License credentials verified. Unauthorized access is strictly logged and audited.</span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
            Don't have an account yet?{" "}
            <Link href="/signup" className="font-bold text-blue-600 hover:underline">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-slate-500 font-medium">Loading portal...</div>}>
      <LoginForm />
    </Suspense>
  );
}

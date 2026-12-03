"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { 
  Pill, 
  Bell, 
  FileText, 
  MessageCircle, 
  ChevronRight, 
  Loader2, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  UploadCloud, 
  ShieldCheck, 
  Activity,
  Calendar,
  AlertCircle
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, Reminder, Prescription, AdherenceSummary } from "@/lib/api-client";

export default function PatientDashboard() {
  const { user, role } = useAuth();
  const router = useRouter();

  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [adherence, setAdherence] = useState<AdherenceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (role === "doctor") {
      router.push("/doctor");
      return;
    }

    async function loadDashboardData() {
      try {
        setLoading(true);
        const [remindersData, rxData, adherenceData] = await Promise.allSettled([
          apiClient.listReminders(),
          apiClient.listPrescriptions(),
          apiClient.getAdherenceSummary(),
        ]);

        setReminders(remindersData.status === "fulfilled" ? remindersData.value : []);
        setPrescriptions(rxData.status === "fulfilled" ? rxData.value : []);
        setAdherence(adherenceData.status === "fulfilled" ? adherenceData.value : null);
        const failures = [remindersData, rxData, adherenceData]
          .filter((result): result is PromiseRejectedResult => result.status === "rejected")
          .map((result) => result.reason instanceof Error ? result.reason.message : "A dashboard request failed.");
        setErrorMessage(failures.length ? failures.join(" ") : null);
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
        setErrorMessage(err instanceof Error ? err.message : "Unable to load dashboard data.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [user, role, router]);

  const handleMarkTaken = async (reminderId: string) => {
    try {
      setMarkingId(reminderId);
      await apiClient.markDoseTaken(reminderId);
      
      // Update local state smoothly
      setReminders((prev) =>
        prev.map((r) => (r.id === reminderId ? { ...r, status: "completed" as const } : r))
      );
    } catch (err) {
      console.error("Failed to mark dose taken:", err);
      setErrorMessage(err instanceof Error ? err.message : "Unable to record the dose. Please try again.");
    } finally {
      setMarkingId(null);
    }
  };

  if (!user) return null;

  const completed = reminders.filter((r) => r.status === "completed").length;
  const total = reminders.length;
  const adherenceRate = Math.round(adherence?.adherence_percentage ?? 0);
  const nextReminder = reminders.find((r) => r.status !== "completed") || reminders[0];

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto space-y-8 bg-slate-50/50 min-h-screen">
      {/* Welcome Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-200">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            MediScan Smart Health Hub
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Good morning, {user.name ? user.name.split(" ")[0] : "Anil"} 👋
          </h1>
          <p className="text-slate-600 text-base font-medium">
            Here is your daily medical overview, scheduled doses, and verified prescriptions.
          </p>
        </div>

        <Link
          href="/prescriptions/new"
          className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm px-6 py-3.5 rounded-2xl shadow-lg shadow-blue-600/25 flex items-center gap-2.5 transition-all hover:scale-[1.02] cursor-pointer shrink-0"
        >
          <UploadCloud className="w-5 h-5" />
          Scan New Prescription
        </Link>
      </div>

      <SafetyDisclaimer />
      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      {/* Primary Clinical KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Metric 1 */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Active Medicines</span>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <Pill className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900">{loading ? "..." : total}</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">Prescribed & monitored</p>
        </div>

        {/* Metric 2 */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Today's Doses</span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-black text-slate-900">{loading ? "..." : completed}</p>
            <span className="text-base font-bold text-slate-500">of {loading ? "..." : total} taken</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
            <div 
              className="bg-emerald-500 h-2 rounded-full transition-all duration-500" 
              style={{ width: `${adherenceRate}%` }}
            />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Adherence Rate</span>
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-purple-700">{loading ? "..." : `${adherenceRate}%`}</p>
          <p className="text-xs font-semibold text-emerald-700 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> High clinical consistency
          </p>
        </div>

        {/* Metric 4 */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Next Dose</span>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-900 truncate">
            {nextReminder ? nextReminder.medicineName.split(" ")[0] : "None"}
          </p>
          <p className="text-xs font-bold text-amber-800 mt-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {nextReminder ? nextReminder.time : "Schedule completed"}
          </p>
        </div>
      </div>

      {/* Main Grid: Today's Medication & Side Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Today's Schedule */}
        <div className="lg:col-span-2 space-y-5">
          <div className="flex items-center justify-between bg-white px-6 py-4 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h2 className="text-xl font-black text-slate-900">Today's Medication Schedule</h2>
              <p className="text-slate-500 text-xs font-semibold mt-0.5">Automated reminders with one-click dose tracking</p>
            </div>
            <Link 
              href="/reminders" 
              className="text-xs font-extrabold text-blue-600 hover:text-blue-800 flex items-center gap-1 uppercase tracking-wider"
            >
              Manage Schedule <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="p-12 bg-white rounded-2xl border border-slate-200 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="font-bold text-sm">Loading today's clinical medication schedule...</p>
            </div>
          ) : reminders.length === 0 ? (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center space-y-3">
              <Pill className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-slate-700 font-bold text-base">No medication reminders currently scheduled.</p>
              <Link 
                href="/reminders" 
                className="inline-block bg-blue-600 text-white font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl shadow-md"
              >
                + Add Medication Reminder
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {reminders.map((r) => {
                const isTaken = r.status === "completed";
                return (
                  <div
                    key={r.id}
                    className={`bg-white rounded-2xl p-5 border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm hover:shadow-md ${
                      isTaken ? "border-emerald-200 bg-emerald-50/20" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      {/* Time Block */}
                      <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-2xl font-black shrink-0 ${
                        isTaken ? "bg-emerald-100 text-emerald-800" : "bg-blue-50 text-blue-700 border border-blue-100"
                      }`}>
                        <span className="text-base leading-none">{r.time ? r.time.split(" ")[0] : "08:00"}</span>
                        <span className="text-[10px] uppercase font-bold tracking-wider mt-1">{r.time ? r.time.split(" ")[1] : "AM"}</span>
                      </div>

                      {/* Info Block */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-lg text-slate-900">{r.medicineName}</h4>
                          {isTaken && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Done
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 text-sm font-medium">
                          Dosage: <strong className="text-slate-800">{r.dosage}</strong> • Frequency: <strong className="text-slate-800">{r.frequency}</strong>
                        </p>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div>
                      {isTaken ? (
                        <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-600 text-white shadow-sm">
                          <CheckCircle2 className="w-4 h-4" /> Dose Recorded
                        </div>
                      ) : (
                        <button
                          onClick={() => handleMarkTaken(r.id)}
                          disabled={markingId === r.id}
                          className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {markingId === r.id ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" /> Recording...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" /> Mark Taken
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Quick Actions & Recent Prescriptions */}
        <div className="space-y-6">
          {/* Quick Actions Grid */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-lg font-black text-slate-900">Quick Clinical Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/prescriptions/new"
                className="p-4 rounded-2xl border-2 border-blue-100 bg-blue-50/50 hover:bg-blue-100 hover:border-blue-300 transition-all flex flex-col items-center text-center gap-2.5 group"
              >
                <div className="p-3 rounded-xl bg-blue-600 text-white shadow-md group-hover:scale-110 transition-transform">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Scan Rx</p>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">AI OCR Analysis</p>
                </div>
              </Link>

              <Link
                href="/medicines"
                className="p-4 rounded-2xl border-2 border-emerald-100 bg-emerald-50/50 hover:bg-emerald-100 hover:border-emerald-300 transition-all flex flex-col items-center text-center gap-2.5 group"
              >
                <div className="p-3 rounded-xl bg-emerald-600 text-white shadow-md group-hover:scale-110 transition-transform">
                  <Pill className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Medicines</p>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">Safety & Prices</p>
                </div>
              </Link>

              <Link
                href="/reminders"
                className="p-4 rounded-2xl border-2 border-amber-100 bg-amber-50/50 hover:bg-amber-100 hover:border-amber-300 transition-all flex flex-col items-center text-center gap-2.5 group"
              >
                <div className="p-3 rounded-xl bg-amber-600 text-white shadow-md group-hover:scale-110 transition-transform">
                  <Bell className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Reminders</p>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">Daily Alerts</p>
                </div>
              </Link>

              <Link
                href="/assistant"
                className="p-4 rounded-2xl border-2 border-purple-100 bg-purple-50/50 hover:bg-purple-100 hover:border-purple-300 transition-all flex flex-col items-center text-center gap-2.5 group"
              >
                <div className="p-3 rounded-xl bg-purple-600 text-white shadow-md group-hover:scale-110 transition-transform">
                  <MessageCircle className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Ask AI</p>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">Clinical Chat</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Recent Prescriptions */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Recent Prescriptions</h3>
              <Link href="/prescriptions" className="text-xs font-extrabold text-blue-600 hover:text-blue-800 uppercase tracking-wider">
                View All
              </Link>
            </div>

            {prescriptions.length === 0 ? (
              <div className="p-6 text-center text-slate-500 border border-slate-100 rounded-2xl text-xs font-semibold">
                No recent prescriptions found.
              </div>
            ) : (
              <div className="space-y-3">
                {prescriptions.slice(0, 3).map((rx) => {
                  const isVerified = rx.status === "verified";
                  return (
                    <Link
                      key={rx.id}
                      href={`/prescriptions/${rx.id}`}
                      className="block p-3.5 rounded-2xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/20 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2.5 rounded-xl ${isVerified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-extrabold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">
                              {rx.doctorName || "Dr. Rahul Patel"}
                            </p>
                            <p className="text-xs text-slate-500 font-medium">
                              {rx.date} • {rx.medicines?.length || 1} medicines
                            </p>
                          </div>
                        </div>

                        <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                          isVerified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        }`}>
                          {isVerified ? "Verified" : "Needs Review"}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

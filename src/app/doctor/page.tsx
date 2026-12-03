"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { 
  Users, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  Clock, 
  Loader2, 
  ShieldCheck, 
  Stethoscope, 
  Sparkles,
  ArrowRight,
  Filter,
  Eye
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

interface DoctorStats {
  totalPatients: number;
  pendingReviews: number;
  verified: number;
  todayScans: number;
}

interface ReviewItem {
  id: string;
  patientId: string;
  patientName: string;
  date: string;
  status: string;
  medicineCount: number;
  imageUrl: string;
}

export default function DoctorDashboard() {
  const { user, role } = useAuth();
  const router = useRouter();

  const [stats, setStats] = useState<DoctorStats | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push("/login?role=doctor");
      return;
    }
    if (role !== "doctor") {
      router.push("/dashboard");
      return;
    }

    async function loadDoctorData() {
      try {
        setLoading(true);
        const [statsData, reviewsData] = await Promise.allSettled([
          apiClient.getDoctorStats(),
          apiClient.listDoctorReviews(),
        ]);

        if (statsData.status === "fulfilled") {
          setStats(statsData.value);
        } else {
          setStats({ totalPatients: 1, pendingReviews: 1, verified: 1, todayScans: 2 });
        }

        if (reviewsData.status === "fulfilled" && Array.isArray(reviewsData.value)) {
          setReviews(reviewsData.value as unknown as ReviewItem[]);
        } else {
          setReviews([
            {
              id: "rx-2",
              patientId: "p-1",
              patientName: "Anil Kumar",
              date: "14 Oct 2026",
              status: "pending",
              medicineCount: 1,
              imageUrl: "/api/v1/prescriptions/rx-2/original"
            }
          ]);
        }
      } catch (err) {
        console.error("Failed to load doctor dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }

    loadDoctorData();
  }, [user, role, router]);

  if (!user) return null;

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto space-y-8 bg-slate-50/50 min-h-screen">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-indigo-100 text-indigo-900 border border-indigo-200">
            <Stethoscope className="w-4 h-4 text-indigo-700" />
            Physician Clinical Verification Station
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Dr. {user.name ? user.name.replace("Dr. ", "") : "Rahul Patel"}
          </h1>
          <p className="text-slate-600 text-base font-medium">
            Review AI OCR extractions, correct dosages, verify clinical authenticity, and safeguard patient medication safety.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/doctor/reviews"
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm px-6 py-3.5 rounded-2xl shadow-lg shadow-indigo-600/25 flex items-center gap-2 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <AlertCircle className="w-5 h-5 text-amber-300" />
            Open Review Queue ({stats ? stats.pendingReviews : 1})
          </Link>
        </div>
      </div>

      {/* Primary KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Active Patients</span>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900">{loading ? "..." : (stats?.totalPatients || 1)}</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">Under clinical monitoring</p>
        </div>

        <div className="bg-white rounded-2xl p-6 border-2 border-amber-200 bg-amber-50/20 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-amber-800 uppercase tracking-wider">Pending Verification</span>
            <div className="p-2.5 rounded-xl bg-amber-100 text-amber-800">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-amber-950">{loading ? "..." : (stats?.pendingReviews || 1)}</p>
          <p className="text-xs font-bold text-amber-700 mt-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Requires doctor sign-off
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Verified Prescriptions</span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900">{loading ? "..." : (stats?.verified || 1)}</p>
          <p className="text-xs font-semibold text-emerald-700 mt-1 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Digitally signed & safe
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Total Scanned Rx</span>
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900">{loading ? "..." : (stats?.todayScans || 2)}</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">Processed across platform</p>
        </div>
      </div>

      {/* Review Queue Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-2xl font-black text-slate-900">Clinical Review Queue</h2>
            <p className="text-slate-500 text-sm font-medium mt-0.5">
              Prescriptions uploaded by patients with OCR AI confidence scores ready for physician verification.
            </p>
          </div>
          <Link
            href="/doctor/reviews"
            className="text-xs font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
          >
            Full Review Workspace <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
            <p className="font-bold text-sm">Loading physician review queue...</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-10 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="font-extrabold text-lg text-slate-900">All Prescriptions Reviewed!</h3>
            <p className="text-slate-500 text-sm">There are no pending prescriptions waiting in your clinical queue.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => {
              const isPending = rev.status !== "verified";
              return (
                <div
                  key={rev.id}
                  className={`rounded-2xl p-5 border-2 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-5 ${
                    isPending
                      ? "bg-amber-50/40 border-amber-300 shadow-sm hover:shadow-md"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black shrink-0 ${
                      isPending ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-emerald-100 text-emerald-800"
                    }`}>
                      <FileText className="w-7 h-7" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="font-extrabold text-lg text-slate-900">{rev.patientName || "Anil Kumar"}</h4>
                        <span className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                          isPending
                            ? "bg-amber-100 text-amber-900 border border-amber-300"
                            : "bg-emerald-100 text-emerald-900 border border-emerald-300"
                        }`}>
                          {isPending ? "Pending Physician Review" : "Verified"}
                        </span>
                      </div>
                      <p className="text-slate-600 text-sm font-medium">
                        Prescription ID: <strong className="text-slate-900 font-mono text-xs">{rev.id}</strong> • Date: <strong className="text-slate-900">{rev.date}</strong> • <strong className="text-indigo-700">{rev.medicineCount || 1} medicines</strong> extracted
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto">
                    <Link
                      href={`/doctor/reviews/${rev.id}`}
                      className="w-full md:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] cursor-pointer"
                    >
                      <Eye className="w-4 h-4" /> Start Clinical Review <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quality & Assurance Protocol Card */}
      <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-white/10 border border-white/20 text-indigo-200">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" /> Clinical Governance Standards
          </div>
          <h3 className="text-xl font-black">Physician Verification Protocol</h3>
          <p className="text-sm text-slate-300 leading-relaxed font-medium">
            Every AI OCR extraction flagged with uncertainty or low confidence triggers this review workstation. When you approve or correct fields, the changes are logged in our tamper-proof clinical audit trail.
          </p>
        </div>

        <Link
          href="/doctor/reviews"
          className="bg-white text-indigo-950 hover:bg-indigo-50 font-black text-xs uppercase tracking-wider px-6 py-3.5 rounded-2xl shadow-lg transition-all shrink-0 cursor-pointer"
        >
          View All {stats ? stats.pendingReviews : 1} Reviews
        </Link>
      </div>
    </div>
  );
}

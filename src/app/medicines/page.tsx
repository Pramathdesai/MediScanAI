"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { Pill, ChevronRight, Tag, ArrowRightLeft, Loader2, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, Medicine } from "@/lib/api-client";

export default function MedicinesPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      try {
        setLoading(true);
        setLoadError(false);
        const results = await apiClient.listMedicines(searchQuery);
        if (!cancelled) setMedicines(results);
      } catch (err) {
        console.error("Failed to fetch medicines catalog:", err);
        if (!cancelled) {
          setMedicines([]);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [user, router, searchQuery]);

  if (!user) return null;

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-8 bg-slate-50/50 min-h-screen">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Medicine Reference Directory
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Medicine Catalog</h1>
          <p className="text-slate-600 text-sm mt-0.5 font-medium">
            Search the Kaggle India medicine dataset. Entries are reference data, not clinically verified advice.
          </p>
        </div>

        <div className="w-full md:w-72">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search medicine or composition..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-semibold focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100 transition-all"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-16 bg-white rounded-3xl border border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          <p className="font-bold text-sm">Searching medicine reference catalog...</p>
        </div>
      ) : loadError ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-red-200 space-y-2">
          <p className="text-lg font-bold text-red-800">Medicine catalog could not be loaded.</p>
          <p className="text-sm text-slate-600">Check the backend connection and try again.</p>
        </div>
      ) : medicines.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border-2 border-dashed border-slate-300 space-y-2">
          <Pill className="w-12 h-12 mx-auto text-slate-400" />
          <p className="text-lg font-bold text-slate-900">No matching medicines found.</p>
          <p className="text-sm text-slate-500">Try a different medicine name or composition.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {medicines.map((med) => (
            <div
              key={med.id}
              className="bg-white rounded-2xl p-6 border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
            >
              <div className="flex items-start gap-4 flex-1">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 shadow-inner">
                  <Pill className="w-7 h-7" />
                </div>

                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-black text-xl text-slate-900">{med.name}</h3>
                    {!med.isVerified && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full">
                        Dataset Reference · Not Verified
                      </span>
                    )}
                    {med.isDiscontinued && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-red-100 text-red-900 border border-red-300 px-2.5 py-0.5 rounded-full">
                        Discontinued
                      </span>
                    )}
                    {med.isVerified && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" /> Verified Formula
                      </span>
                    )}
                  </div>

                  <p className="text-slate-600 font-bold text-sm">{med.genericName}</p>
                  <p className="text-slate-500 text-xs leading-relaxed line-clamp-2">{med.purpose}</p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 w-full md:w-auto">
                <Link
                  href={`/medicines/${med.id}`}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs uppercase tracking-wider shadow-sm flex items-center justify-center gap-1.5 transition-all"
                >
                  Medicine Details <ChevronRight className="w-4 h-4" />
                </Link>
                <Link
                  href={`/medicines/${med.id}/prices`}
                  className="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                >
                  <Tag className="w-3.5 h-3.5 text-blue-600" /> Reference Price
                </Link>
                <Link
                  href={`/medicines/${med.id}/alternatives`}
                  className="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-600" /> Alternatives
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

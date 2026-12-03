"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Info, AlertTriangle, Thermometer, Activity, Tag, ArrowRightLeft, Bell, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, Medicine } from "@/lib/api-client";

export default function MedicineDetailsPage() {
  const { user } = useAuth();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    async function loadMedicine() {
      try {
        setLoading(true);
        const data = await apiClient.getMedicine(id);
        setMedicine(data);
      } catch (err) {
        console.error("Failed to load medicine details:", err);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      loadMedicine();
    }
  }, [user, id, router]);

  if (!user) return null;

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p>Loading medicine pharmacology details...</p>
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="p-8 text-center max-w-md mx-auto space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">Medicine Not Found</h2>
        <p className="text-slate-600">The requested medicine could not be found in the reference catalog.</p>
        <button
          onClick={() => router.back()}
          className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium"
        >
          Go Back
        </button>
      </div>
    );
  }

  const isHistoricalSeed = medicine.sourceProvenance?.startsWith("Historical demo record");

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-900 text-sm font-medium mb-2 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div>
          <span className="inline-block bg-amber-100 text-amber-900 text-sm font-semibold px-3 py-1 rounded-full mb-3">
            {isHistoricalSeed
              ? "Historical record · Not clinically verified"
              : "Dataset reference · Not clinically verified"}
          </span>
          <h1 className="text-4xl font-bold text-slate-900 mb-2">{medicine.name}</h1>
          <p className="text-xl text-slate-600">{medicine.genericName}</p>
          {medicine.manufacturerName && (
            <p className="text-sm text-slate-500 mt-2">
              Manufacturer listed in source: {medicine.manufacturerName}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3 mt-4 md:mt-0">
          <Link
            href="/reminders"
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 text-white rounded-xl font-medium hover:bg-orange-600 transition-colors"
          >
            <Bell className="w-4 h-4" /> Set Reminder
          </Link>
          <Link
            href={`/medicines/${medicine.id}/prices`}
            className="flex items-center gap-2 px-4 py-2.5 border border-slate-300 text-slate-700 rounded-xl font-medium hover:bg-slate-100 transition-colors"
          >
            <Tag className="w-4 h-4" /> Reference Price
          </Link>
          <Link
            href={`/medicines/${medicine.id}/alternatives`}
            className="flex items-center gap-2 px-4 py-2.5 border border-slate-300 text-slate-700 rounded-xl font-medium hover:bg-slate-100 transition-colors"
          >
            <ArrowRightLeft className="w-4 h-4" /> Generic Alternatives
          </Link>
        </div>
      </div>

      <SafetyDisclaimer />

      {medicine.isDiscontinued && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
          The source dataset marks this medicine as discontinued. Verify its current status with a licensed pharmacist.
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border-l-4 border-l-primary bg-slate-50">
          <CardContent className="p-6">
            <h3 className="flex items-center text-xl font-bold mb-4">
              <Info className="w-5 h-5 mr-2 text-primary" /> What is this medicine?
            </h3>
            <p className="text-lg text-slate-800 leading-relaxed">{medicine.purpose}</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-orange-400 bg-orange-50/50">
          <CardContent className="p-6">
            <h3 className="flex items-center text-xl font-bold mb-4 text-orange-800">
              <AlertTriangle className="w-5 h-5 mr-2" /> Important Precautions
            </h3>
            <ul className="space-y-3">
              {medicine.precautions && medicine.precautions.length > 0 ? (
                medicine.precautions.map((p, idx) => (
                  <li key={idx} className="flex items-start">
                    <div className="w-2 h-2 rounded-full bg-orange-400 mt-2.5 mr-3 shrink-0" />
                    <span className="text-lg text-slate-800">{p}</span>
                  </li>
                ))
              ) : (
                <li className="text-slate-500">Always consult your physician before taking this medication.</li>
              )}
            </ul>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-400 bg-red-50/50">
          <CardContent className="p-6">
            <h3 className="flex items-center text-xl font-bold mb-4 text-red-800">
              <Thermometer className="w-5 h-5 mr-2" /> Common Side Effects
            </h3>
            <ul className="space-y-3">
              {medicine.sideEffects && medicine.sideEffects.length > 0 ? (
                medicine.sideEffects.map((e, idx) => (
                  <li key={idx} className="flex items-start">
                    <div className="w-2 h-2 rounded-full bg-red-400 mt-2.5 mr-3 shrink-0" />
                    <span className="text-lg text-slate-800">{e}</span>
                  </li>
                ))
              ) : (
                <li className="text-slate-500">No common side effects reported. Consult physician if unwell.</li>
              )}
            </ul>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-slate-300">
          <CardContent className="p-6">
            <h3 className="flex items-center text-xl font-bold mb-4">
              <Activity className="w-5 h-5 mr-2 text-slate-600" /> Composition
            </h3>
            <p className="text-lg text-slate-800 mb-6">{medicine.composition || "Active pharmaceutical ingredients"}</p>
            <div className="pt-6 border-t">
              <h4 className="font-semibold mb-2">Have questions?</h4>
              <p className="text-slate-600 text-sm mb-4">Ask MediScan Assistant about this medicine.</p>
              <Link
                href="/assistant"
                className="block text-center bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium py-2.5 px-4 rounded-xl transition-colors"
              >
                Ask AI Assistant
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

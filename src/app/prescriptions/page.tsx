"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { apiClient, ApiError, Prescription } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, ChevronRight, CheckCircle2, Clock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function PrescriptionsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    const loadPrescriptions = async () => {
      setLoading(true);
      try {
        const remote = await apiClient.listPrescriptions();
        setPrescriptions(remote);
        setErrorMessage(null);
      } catch (error) {
        setPrescriptions([]);
        setErrorMessage((error as ApiError).message || "Unable to load prescriptions.");
      } finally {
        setLoading(false);
      }
    };

    loadPrescriptions();
  }, [user, router]);

  if (!user) return null;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Prescription History</h1>
          <p className="text-lg text-slate-600 mt-1">All your analyzed prescriptions in one place.</p>
        </div>
        <button
          onClick={() => router.push("/prescriptions/new")}
          className="bg-primary text-white px-5 py-2.5 rounded-xl font-medium hover:bg-primary/90 transition-colors text-sm"
        >
          Scan Prescription
        </button>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto mb-2" />
          Loading prescriptions...
        </div>
      ) : prescriptions.length === 0 ? (
        <div className="text-center py-20">
          <FileText className="w-16 h-16 text-slate-200 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No prescriptions yet</h3>
          <p className="text-slate-500 mb-6">Upload your first prescription to get started.</p>
          <button
            onClick={() => router.push("/prescriptions/new")}
            className="bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
          >
            Scan Prescription
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {prescriptions.map((rx) => (
            <Card
              key={rx.id}
              className="cursor-pointer hover:border-primary hover:shadow-md transition-all"
              onClick={() => router.push(`/prescriptions/${rx.id}`)}
            >
              <CardContent className="p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="bg-primary/10 p-3 rounded-xl text-primary">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{rx.doctorName}</h3>
                    <p className="text-slate-500">{rx.date} • {rx.medicines.length} medicines</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {rx.status === "verified" ? (
                    <span className="flex items-center gap-1.5 text-green-700 bg-green-50 px-3 py-1 rounded-full text-sm font-medium">
                      <CheckCircle2 className="w-4 h-4" /> Verified
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-blue-700 bg-blue-50 px-3 py-1 rounded-full text-sm font-medium">
                      <Clock className="w-4 h-4" /> Analyzed
                    </span>
                  )}
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

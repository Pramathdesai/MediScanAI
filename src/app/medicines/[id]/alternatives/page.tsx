"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Pill, AlertCircle, Loader2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, Medicine, MedicineAlternative } from "@/lib/api-client";

export default function GenericAlternativesPage() {
  const { user } = useAuth();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [alternatives, setAlternatives] = useState<MedicineAlternative[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    async function loadAlternatives() {
      try {
        setLoading(true);
        const [medData, altData] = await Promise.all([
          apiClient.getMedicine(id),
          apiClient.getMedicineAlternatives(id),
        ]);
        setMedicine(medData);
        setAlternatives(altData);
      } catch (err) {
        console.error("Failed to load alternatives data:", err);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      loadAlternatives();
    }
  }, [user, id, router]);

  if (!user) return null;

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p>Loading dataset-listed substitutes...</p>
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="p-8 text-center max-w-md mx-auto space-y-4">
        <h2 className="text-2xl font-bold mb-2">Medicine Not Found</h2>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-4 text-slate-500">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Medicine Details
      </Button>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-slate-900">Dataset-listed Substitutes</h1>
        <p className="text-xl text-slate-600">
          Names listed as substitutes for{" "}
          <span className="font-semibold text-slate-900">{medicine.name}</span>
        </p>
      </div>

      <SafetyDisclaimer />

      <div className="bg-orange-50 border border-orange-200 text-orange-800 p-4 rounded-xl flex gap-3">
        <AlertCircle className="w-6 h-6 shrink-0 mt-0.5 text-orange-600" />
        <p className="text-sm md:text-base">
          <strong>Important:</strong> These names are copied from the dataset and have not been clinically checked for equivalence. Never substitute or change prescribed medications without explicit authorization from your doctor or pharmacist.
        </p>
      </div>

      <Card className="bg-slate-50 border-slate-200 mb-8">
        <CardHeader className="pb-3 border-b border-slate-200">
          <CardTitle className="text-lg text-slate-500 font-medium">Original Medicine</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{medicine.name}</h2>
              <p className="text-lg text-slate-600">{medicine.genericName}</p>
            </div>
            <div className="bg-primary/10 text-primary p-3 rounded-xl">
              <Pill className="w-6 h-6" />
            </div>
          </div>
        </CardContent>
      </Card>

      <h3 className="text-xl font-bold text-slate-800 mt-8 mb-4">Dataset-listed names</h3>

      {alternatives.length === 0 ? (
        <Card className="bg-slate-50 border-dashed">
          <CardContent className="p-12 text-center text-slate-500">
            No known alternatives found for this medicine in the catalog.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {alternatives.map((alt, idx) => (
            <Card key={idx} className="hover:border-primary/50 transition-colors">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{alt.name}</h3>
                    {alt.manufacturer && (
                      <p className="text-slate-600 mt-1">Manufacturer: {alt.manufacturer}</p>
                    )}
                    <div className="inline-flex items-center mt-3 bg-amber-50 text-amber-800 px-3 py-1 rounded-full text-sm font-medium">
                      <Pill className="w-4 h-4 mr-2" />
                      {alt.match}
                    </div>
                  </div>
                  {alt.price != null && (
                    <div className="text-right">
                      <p className="text-sm text-slate-500 mb-1">Dataset reference price</p>
                      <div className="text-3xl font-bold text-slate-900">₹{alt.price.toFixed(2)}</div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

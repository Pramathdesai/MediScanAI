"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Package, Store } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, Medicine } from "@/lib/api-client";

export default function PriceComparisonPage() {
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
        setMedicine(await apiClient.getMedicine(id));
      } catch (err) {
        console.error("Failed to load medicine reference price:", err);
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
        <p>Fetching verified pharmacy price comparisons...</p>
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
        <h1 className="text-3xl font-bold text-slate-900">Dataset Reference Price</h1>
        <p className="text-xl text-slate-600">
          Price information listed for <span className="font-semibold text-slate-900">{medicine.name}</span>
        </p>
      </div>

      <SafetyDisclaimer />

      <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-sm text-amber-800">
        <strong>Dataset snapshot only:</strong> This is a price from the Kaggle reference dataset, not a live pharmacy quote. Price and availability may have changed; confirm with a licensed pharmacy. Do not use this information to change a prescription.
      </div>

      {medicine.referencePrice == null ? (
        <Card className="bg-slate-50 border-dashed">
          <CardContent className="p-12 text-center text-slate-500">
            No price information is listed in the source dataset.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-slate-100 text-slate-600">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {medicine.manufacturerName || "Manufacturer not listed"}
                </h2>
                <p className="text-slate-500 mt-1 flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  {medicine.packSizeLabel || "Pack size not listed"}
                </p>
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-900">
              ₹{medicine.referencePrice.toFixed(2)}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

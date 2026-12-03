"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { apiClient, ApiError, Prescription } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Maximize2, FileDown, Search } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function PrescriptionResultsPage() {
  const { user } = useAuth();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [image, setImage] = useState<{ prescriptionId: string; url: string } | null>(null);
  const [imageError, setImageError] = useState<{ prescriptionId: string; message: string } | null>(null);
  const loadedPrescriptionId = prescription?.id;

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    const loadPrescription = async () => {
      setLoading(true);
      try {
        const remote = await apiClient.getPrescription(id);
        setPrescription(remote);
        setErrorMessage(null);
      } catch (error) {
        setPrescription(null);
        setErrorMessage((error as ApiError).message || "Unable to load this prescription.");
      } finally {
        setLoading(false);
      }
    };

    loadPrescription();
  }, [user, id, router]);

  useEffect(() => {
    if (!loadedPrescriptionId) return;
    let objectUrl: string | null = null;
    let cancelled = false;

    apiClient.getPrescriptionImage(id)
      .then((image) => {
        objectUrl = URL.createObjectURL(image);
        if (!cancelled) setImage({ prescriptionId: loadedPrescriptionId, url: objectUrl });
      })
      .catch((error: ApiError) => {
        if (!cancelled) {
          setImageError({
            prescriptionId: loadedPrescriptionId,
            message: error.message || "Unable to load the prescription image.",
          });
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, loadedPrescriptionId]);

  if (!user) return null;

  if (loading) {
    return (
      <div className="p-16 text-center space-y-4">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" />
        <p className="text-slate-600">Loading prescription analysis...</p>
      </div>
    );
  }

  if (!prescription) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-2xl font-bold mb-4">Prescription Not Found</h2>
        <button onClick={() => router.push("/dashboard")} className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const imageSrc = image?.prescriptionId === id ? image.url : null;
  const currentImageError = imageError?.prescriptionId === id ? imageError.message : null;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Prescription Analysis</h1>
        </div>
        <div className={`flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm ${prescription.status === "verified" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"}`}>
          <CheckCircle2 className="w-5 h-5" />
          {prescription.status === "verified" ? "Doctor Verified" : "Needs professional review"}
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      <SafetyDisclaimer />

      {prescription.medicines.length > 0 ? (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          Showing OCR text only. No medicine names are matched against the catalog. OCR can misread characters; compare each row with the original image.
        </div>
      ) : prescription.warnings && prescription.warnings.length > 0 ? (
        <div role="alert" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          {prescription.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
        </div>
      ) : null}

      <div className="grid lg:grid-cols-2 gap-8 min-h-[600px]">
        {/* Left: Image */}
        <Card className="flex flex-col overflow-hidden bg-slate-100 border-slate-200 min-h-[400px]">
          <div className="p-3 bg-white border-b flex justify-between items-center">
            <span className="font-medium text-slate-700 text-sm">Original Prescription</span>
            <div className="flex gap-1">
              <button className="p-2 rounded hover:bg-slate-100 text-slate-500" title="Zoom"><Search className="w-4 h-4" /></button>
              <button className="p-2 rounded hover:bg-slate-100 text-slate-500" title="Expand"><Maximize2 className="w-4 h-4" /></button>
              <button className="p-2 rounded hover:bg-slate-100 text-slate-500" title="Download"><FileDown className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center p-4">
            {imageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageSrc} alt="Prescription" className="max-w-full max-h-[500px] object-contain shadow-md rounded border border-slate-200 bg-white" />
            ) : (
              <p role={currentImageError ? "alert" : undefined} className="text-sm text-slate-500">{currentImageError || "Loading prescription image..."}</p>
            )}
          </div>
        </Card>

        {/* Right: OCR text */}
        <div className="flex flex-col space-y-4 overflow-y-auto max-h-[calc(100vh-280px)] pr-1">
          <div className="flex justify-between items-end">
            <h2 className="text-xl font-bold">Text read from prescription</h2>
            <span className="text-sm text-slate-500">{prescription.medicines.length} names</span>
          </div>

          {prescription.medicines.length === 0 && (
            <Card>
              <CardContent className="p-5 text-sm text-slate-700">
                <h3 className="font-semibold text-slate-900">No medicine names could be confidently identified</h3>
                <p className="mt-1">
                  The OCR may have read other text, but no clear medicine line was found. Try a clearer image or ask a doctor or pharmacist to review it.
                </p>
              </CardContent>
            </Card>
          )}

          {prescription.medicines.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th scope="col" className="w-16 px-4 py-3 font-semibold">Line</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Tablet name</th>
                  </tr>
                </thead>
                <tbody>
                  {prescription.medicines.map((line, index) => {
                    return (
                      <tr key={line.id || index} className="border-t border-slate-200 align-top">
                        <td className="px-4 py-3 font-medium text-slate-500">{index + 1}</td>
                        <td className="whitespace-pre-wrap break-words px-4 py-3 text-slate-900">{line.name}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

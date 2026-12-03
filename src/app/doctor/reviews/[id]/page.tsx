"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiClient, ApiError, DoctorReview, ExtractedMedicine } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, CheckCircle2, ShieldAlert, Maximize2, Search, Edit2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";

export default function DoctorReviewPage() {
  const { user, role } = useAuth();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [prescription, setPrescription] = useState<DoctorReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [isVerified, setIsVerified] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [image, setImage] = useState<{ prescriptionId: string; url: string } | null>(null);
  const [imageError, setImageError] = useState<{ prescriptionId: string; message: string } | null>(null);
  const loadedPrescriptionId = prescription?.id;
  const [editingMed, setEditingMed] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{ name: string; dosage: string; frequency: string; instructions: string }>({
    name: "",
    dosage: "",
    frequency: "",
    instructions: "",
  });

  useEffect(() => {
    if (!user || role !== "doctor") router.push("/login");
  }, [user, role, router]);

  useEffect(() => {
    const loadPrescription = async () => {
      setLoading(true);
      try {
        const remote = await apiClient.getDoctorReview(id);
        setPrescription(remote);
        setIsVerified(remote.status === "verified");
        setErrorMessage(null);
      } catch (error) {
        setPrescription(null);
        setErrorMessage((error as ApiError).message || "Unable to load this prescription review.");
      } finally {
        setLoading(false);
      }
    };

    if (user && role === "doctor") {
      loadPrescription();
    }
  }, [user, role, id]);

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
      <div className="p-16 text-center text-slate-500">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto mb-2" />
        Loading prescription review...
      </div>
    );
  }

  if (!prescription) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-2xl font-bold mb-4">Prescription Not Found</h2>
        <button onClick={() => router.back()} className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium">
          Go Back
        </button>
      </div>
    );
  }

  const imageSrc = image?.prescriptionId === id ? image.url : null;
  const currentImageError = imageError?.prescriptionId === id ? imageError.message : null;

  const handleVerify = async () => {
    try {
      await apiClient.verifyPrescription(id);
      setErrorMessage(null);
      setIsVerified(true);
      setTimeout(() => router.push("/doctor"), 1200);
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to verify this prescription.");
    }
  };

  const handleFlag = async () => {
    try {
      await apiClient.flagPrescription(id, "Flagged by reviewing doctor for clarification");
      alert("Prescription has been flagged.");
      router.push("/doctor");
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to flag this prescription.");
    }
  };

  const startEdit = (med: ExtractedMedicine) => {
    setEditingMed(med.id);
    setEditValues({
      name: med.verified_name || (
        typeof med.evidence?.matched_line === "string"
          ? med.evidence.matched_line
          : med.name
      ),
      dosage: med.verified_dosage || med.dosage,
      frequency: med.verified_frequency || med.frequency,
      instructions: med.verified_instructions || med.instructions,
    });
  };

  const saveEdit = async (medId: string) => {
    try {
      await apiClient.correctMedicineField(id, medId, editValues);
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to save the medicine corrections.");
      return;
    }
    setErrorMessage(null);
    setPrescription((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        medicines: prev.medicines.map((m) =>
          m.id === medId
            ? {
                ...m,
                verified_name: editValues.name,
                name: editValues.name,
                verified_dosage: editValues.dosage,
                dosage: editValues.dosage,
                verified_frequency: editValues.frequency,
                frequency: editValues.frequency,
                verified_instructions: editValues.instructions,
                instructions: editValues.instructions,
              }
            : m
        ),
      };
    });
    setEditingMed(null);
  };

  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto space-y-6">
      <button onClick={() => router.back()} className="flex items-center gap-2 text-slate-500 hover:text-slate-900 text-sm font-medium mb-2 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Review AI Extraction</h1>
          <p className="text-slate-600 mt-1">Prescription Date: <strong>{prescription.date}</strong></p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleFlag}
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-50 text-orange-600 border border-orange-200 rounded-xl font-medium hover:bg-orange-100 transition-colors"
          >
            <ShieldAlert className="w-4 h-4" /> Flag Issue
          </button>
          <button
            onClick={handleVerify}
            disabled={isVerified}
            className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors disabled:opacity-60"
          >
            <CheckCircle2 className="w-5 h-5" />
            {isVerified ? "Verified ✓" : "Verify All Data"}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      {isVerified && (
        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          Prescription successfully verified! Redirecting to dashboard…
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-8 min-h-[600px]">
        {/* Image */}
        <Card className="flex flex-col overflow-hidden bg-slate-100 border-slate-200">
          <div className="p-3 bg-white border-b flex justify-between items-center">
            <span className="font-medium text-slate-700 text-sm">Original Prescription Image</span>
            <div className="flex gap-1">
              <button className="p-2 rounded hover:bg-slate-100 text-slate-500"><Search className="w-4 h-4" /></button>
              <button className="p-2 rounded hover:bg-slate-100 text-slate-500"><Maximize2 className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center p-4">
            {imageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageSrc} alt="Prescription" className="max-w-full max-h-[550px] object-contain shadow-md rounded border border-slate-200 bg-white" />
            ) : (
              <p role={currentImageError ? "alert" : undefined} className="text-sm text-slate-500">{currentImageError || "Loading prescription image..."}</p>
            )}
          </div>
        </Card>

        {/* Extracted Info */}
        <div className="flex flex-col space-y-4 overflow-y-auto max-h-[80vh] pr-1">
          <div className="flex justify-between items-end">
            <h2 className="text-xl font-bold">AI Extracted Data</h2>
            <span className="text-sm text-slate-500">Review and correct if necessary</span>
          </div>

          {prescription.medicines.map((med, index) => {
            const scannedText = typeof med.evidence?.matched_line === "string"
              ? med.evidence.matched_line
              : med.name;
            const doctorVerified = ["verified", "corrected"].includes(med.verification_status || "");

            return (
            <Card key={med.id || index} className="border-l-4 border-l-primary shadow-sm relative overflow-hidden">
              {isVerified && (
                <div className="absolute top-0 right-0 bg-green-500 text-white text-[10px] font-bold px-2 py-1 rounded-bl-lg flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> VERIFIED
                </div>
              )}
              <CardContent className="p-0">
                <div className="p-4 border-b flex justify-between items-center bg-slate-50">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm">{index + 1}</div>
                    <h3 className="font-bold text-slate-900">{doctorVerified ? med.verified_name || med.name : scannedText}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${["verified", "corrected"].includes(med.verification_status || "") ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                      {doctorVerified
                        ? "Doctor verified"
                        : "OCR text only"}
                    </span>
                    <button
                      onClick={() => (editingMed === med.id ? setEditingMed(null) : startEdit(med))}
                      className="flex items-center gap-1 text-sm text-slate-600 hover:text-primary px-2 py-1 rounded hover:bg-slate-100 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </button>
                  </div>
                </div>

                {editingMed === med.id ? (
                  <div className="p-4 grid grid-cols-2 gap-4 bg-white">
                    <div className="space-y-1">
                      <Label className="text-xs">Medicine Name</Label>
                      <Input
                        value={editValues.name}
                        onChange={(e) => setEditValues({ ...editValues, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Dosage</Label>
                      <Input
                        value={editValues.dosage}
                        onChange={(e) => setEditValues({ ...editValues, dosage: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Frequency</Label>
                      <Input
                        value={editValues.frequency}
                        onChange={(e) => setEditValues({ ...editValues, frequency: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Instructions</Label>
                      <Input
                        value={editValues.instructions}
                        onChange={(e) => setEditValues({ ...editValues, instructions: e.target.value })}
                      />
                    </div>
                    <div className="col-span-2 flex justify-end gap-2 mt-2">
                      <button
                        onClick={() => setEditingMed(null)}
                        className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => saveEdit(med.id)}
                        className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-white">
                    <span className="block text-xs font-medium text-slate-400 mb-1">Text read from prescription</span>
                    <p className="whitespace-pre-wrap break-words text-slate-900 font-medium">{scannedText}</p>
                  </div>
                )}
              </CardContent>
            </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

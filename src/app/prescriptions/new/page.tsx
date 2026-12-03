"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { 
  UploadCloud, 
  Camera, 
  FileImage, 
  ShieldAlert, 
  AlertCircle, 
  Sparkles, 
  Loader2,
  Trash2
} from "lucide-react";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { apiClient } from "@/lib/api-client";

export default function NewPrescriptionPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStepText, setCurrentStepText] = useState("Initializing prescription analysis...");
  const [error, setError] = useState<string | null>(null);

  const updateSelectedFile = (nextFile: File | null) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextPreviewUrl = nextFile ? URL.createObjectURL(nextFile) : null;
    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setFile(nextFile);
  };

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      updateSelectedFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      updateSelectedFile(e.dataTransfer.files[0]);
      setError(null);
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(15);
    setCurrentStepText("Uploading prescription image securely...");
    setError(null);

    try {
      // 1. Upload prescription file
      const uploadedRx = await apiClient.uploadPrescription(file);

      // 2. Start asynchronous OCR & extraction job
      setProgress(35);
      setCurrentStepText("Reading visible text from the prescription image...");
      const job = await apiClient.startAnalysis(uploadedRx.id);

      // 3. Read actual progress from the analysis job.
      let pollFailures = 0;
      let pollInProgress = false;

      const pollInterval = setInterval(async () => {
        if (pollInProgress) return;
        pollInProgress = true;
        try {
          const statusData = await apiClient.getJobStatus(job.job_id);
          pollFailures = 0;

          if (statusData.status === "completed" || statusData.status === "needs_review") {
            clearInterval(pollInterval);
            setProgress(100);
            setCurrentStepText("Analysis complete. Redirecting to clinical results summary...");
            setTimeout(() => {
              router.push(`/prescriptions/${uploadedRx.id}`);
            }, 800);
          } else if (statusData.status === "failed") {
            clearInterval(pollInterval);
            setIsProcessing(false);
            setError(statusData.error || "Analysis failed. Please try again with a clearer image.");
          } else {
            setProgress(statusData.progress);
            setCurrentStepText(statusData.current_step);
          }
        } catch (error) {
          pollFailures += 1;
          if (pollFailures >= 3) {
            clearInterval(pollInterval);
            setIsProcessing(false);
            setError((error as { message?: string })?.message || "Unable to check the analysis status. Please try again.");
          }
        } finally {
          pollInProgress = false;
        }
      }, 900);
    } catch (err: unknown) {
      setIsProcessing(false);
      setError((err as { message?: string })?.message || "Failed to upload prescription. Please verify file format and size.");
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-8 bg-slate-50/50 min-h-screen">
      {/* Page Title */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-200 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            Prescription OCR & Review
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Scan New Prescription</h1>
          <p className="text-slate-600 text-sm mt-0.5 font-medium">
            Upload a clear prescription image to read visible text. Medicine names and instructions must be confirmed by a doctor or pharmacist.
          </p>
        </div>

      </div>

      <SafetyDisclaimer />

      {error && (
        <div className="p-4 bg-rose-50 border-2 border-rose-300 text-rose-950 rounded-2xl text-sm font-bold flex items-center gap-3 shadow-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!isProcessing ? (
        <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-8 sm:p-12 text-center shadow-sm">
          <div onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}>
            {!file ? (
              <div className="flex flex-col items-center space-y-6 max-w-md mx-auto">
                <div className="w-24 h-24 rounded-3xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-inner">
                  <UploadCloud className="w-12 h-12" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-slate-900">Drag & Drop Prescription</h3>
                  <p className="text-slate-500 text-sm font-medium">or choose an image file from your device</p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                  <button
                    onClick={() => document.getElementById("file-upload")?.click()}
                    className="flex-1 min-w-[160px] h-12 px-6 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
                  >
                    <FileImage className="w-4 h-4 text-blue-600" />
                    Browse Image
                  </button>
                  <button
                    onClick={() => document.getElementById("file-upload")?.click()}
                    className="flex-1 min-w-[160px] h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-600/20 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Capture Photo
                  </button>
                  <input
                    id="file-upload"
                    type="file"
                    accept="image/jpeg, image/png, image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>

                <div className="pt-4 border-t border-slate-100 w-full flex items-center justify-between text-xs font-semibold text-slate-400">
                  <span>Supported: JPG, PNG, WEBP</span>
                  <span>Max file size: 10 MB</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center space-y-6 max-w-xl mx-auto">
                <div className="relative w-full max-w-sm h-80 rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-900 shadow-xl flex items-center justify-center">
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt="Prescription preview" className="w-full h-full object-contain" />
                  ) : (
                    <FileImage className="w-16 h-16 text-slate-400" />
                  )}
                  <div className="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-xs text-white text-xs font-bold px-3 py-1 rounded-full border border-white/20">
                    Preview Loaded
                  </div>
                </div>

                <div className="text-center space-y-1">
                  <h3 className="text-lg font-black text-slate-900">{file.name}</h3>
                  <p className="text-xs font-semibold text-slate-500">
                    Size: {(file.size / 1024).toFixed(1)} KB • Format: {file.type || "image/jpeg"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 w-full">
                  <button
                    onClick={() => updateSelectedFile(null)}
                    className="px-5 py-3 rounded-xl border-2 border-slate-300 text-slate-700 font-extrabold text-sm hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Remove Image
                  </button>
                  <button
                    onClick={handleAnalyze}
                    className="px-8 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-base shadow-lg shadow-blue-600/30 flex items-center gap-2.5 transition-all hover:scale-[1.02] cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5 text-amber-300" /> Analyze Prescription with MediScan AI
                  </button>
                </div>

                <div className="bg-amber-50 border-2 border-amber-200 p-4 rounded-2xl flex items-start gap-3 text-left w-full shadow-sm">
                  <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-950 font-medium leading-relaxed">
                    <strong>Clinical Notice:</strong> Ensure the handwriting, medicine names, and doses are clearly framed without excessive glare or shadows. OCR can misread prescriptions; confirm every result with a doctor or pharmacist before use.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Processing State UI */
        <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-xl max-w-2xl mx-auto text-center space-y-8">
          <div className="space-y-2">
            <div className="w-20 h-20 rounded-3xl bg-blue-50 border-2 border-blue-200 text-blue-600 flex items-center justify-center mx-auto shadow-inner">
              <Loader2 className="w-10 h-10 animate-spin" />
            </div>
            <h2 className="text-2xl font-black text-slate-900">MediScan AI Analysis in Progress</h2>
            <p className="text-slate-500 text-sm font-medium">Please wait while text is read from your image and checked against the supported medicine catalog.</p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-600">
              <span>Pipeline Progress</span>
              <span className="text-blue-600">{progress}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden p-0.5 border border-slate-200">
              <div
                className="bg-gradient-to-r from-blue-600 to-indigo-600 h-2 rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-center gap-3 text-slate-800 text-sm font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
            <span>{currentStepText}</span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs font-semibold text-slate-500">
            <div className={`p-3 rounded-xl border ${progress >= 30 ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200"}`}>
              ✓ Image Upload
            </div>
            <div className={`p-3 rounded-xl border ${progress >= 60 ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200"}`}>
              {progress >= 60 ? "✓ OCR Text" : "OCR Processing"}
            </div>
            <div className={`p-3 rounded-xl border ${progress >= 90 ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200"}`}>
              {progress >= 90 ? "✓ Review needed" : "Text matching"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { apiClient, ApiError, DoctorReview } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight, Clock, FileCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function DoctorReviewsPage() {
  const { user, role } = useAuth();
  const router = useRouter();
  const [reviews, setReviews] = useState<DoctorReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user || role !== "doctor") {
      router.push("/login");
      return;
    }

    const loadReviews = async () => {
      setLoading(true);
      try {
        const remote = await apiClient.listDoctorReviews();
        setReviews(remote);
        setErrorMessage(null);
      } catch (error) {
        setReviews([]);
        setErrorMessage((error as ApiError).message || "Unable to load prescription reviews.");
      } finally {
        setLoading(false);
      }
    };

    loadReviews();
  }, [user, role, router]);

  if (!user) return null;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Prescription Reviews</h1>
        <p className="text-lg text-slate-600 mt-1">Pending AI extractions that need clinical verification.</p>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto mb-2" />
          Loading pending reviews...
        </div>
      ) : reviews.length === 0 ? (
        <Card className="p-12 text-center">
          <FileCheck className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h3 className="text-xl font-bold text-slate-900">All caught up!</h3>
          <p className="text-slate-500 mt-1">No pending prescriptions waiting for verification.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((rx) => (
            <Card
              key={rx.id}
              className="hover:border-primary hover:shadow-md transition-all cursor-pointer border-l-4 border-l-orange-400"
              onClick={() => router.push(`/doctor/reviews/${rx.id}`)}
            >
              <CardContent className="p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="bg-orange-100 p-3 rounded-xl text-orange-600">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">
                      {rx.patientName}
                    </h3>
                    <p className="text-slate-500 text-sm">
                      {rx.date} • {rx.medicineCount} medicines extracted
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 px-3 py-1 rounded-full">
                    {rx.status === "verified" ? "Verified" : "Pending"}
                  </span>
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

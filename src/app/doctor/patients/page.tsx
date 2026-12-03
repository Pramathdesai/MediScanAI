"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight, UserCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, ApiError } from "@/lib/api-client";

interface PatientReviewSummary {
  id: string;
  name: string;
  lastReviewDate: string;
  pendingReviews: number;
  reviewId: string;
}

export default function DoctorPatientsPage() {
  const { user, role } = useAuth();
  const router = useRouter();
  const [patients, setPatients] = useState<PatientReviewSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user || role !== 'doctor') router.push('/login');
  }, [user, role, router]);

  useEffect(() => {
    if (!user || role !== "doctor") return;
    const loadPatients = async () => {
      setLoading(true);
      try {
        const reviews = await apiClient.listDoctorReviews();
        const grouped = new Map<string, PatientReviewSummary>();
        for (const review of reviews) {
          const patient = grouped.get(review.patientId);
          if (patient) {
            patient.pendingReviews += 1;
          } else {
            grouped.set(review.patientId, {
              id: review.patientId,
              name: review.patientName,
              lastReviewDate: review.date,
              pendingReviews: 1,
              reviewId: review.id,
            });
          }
        }
        setPatients(Array.from(grouped.values()));
        setErrorMessage(null);
      } catch (error) {
        setPatients([]);
        setErrorMessage((error as ApiError).message || "Unable to load patient review data.");
      } finally {
        setLoading(false);
      }
    };
    loadPatients();
  }, [user, role]);

  if (!user) return null;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Patients</h1>
        <p className="text-lg text-slate-600 mt-1">Patients with prescriptions currently awaiting your review.</p>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
        Patient information is only accessible when the patient has authorized sharing with your practice.
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}
      {loading ? (
        <div className="p-12 text-center text-slate-500">Loading patient records...</div>
      ) : patients.length === 0 ? (
        <Card className="p-12 text-center text-slate-600">No patients currently have prescriptions awaiting review.</Card>
      ) : (
        <div className="space-y-3">
          {patients.map((patient) => (
          <Card key={patient.id} className="hover:border-primary hover:shadow-md transition-all cursor-pointer"
            onClick={() => router.push(`/doctor/reviews/${patient.reviewId}`)}>
            <CardContent className="p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="bg-slate-100 p-3 rounded-full text-slate-600">
                  <UserCircle className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900">{patient.name}</h3>
                  <p className="text-slate-500 text-sm">Latest review: {patient.lastReviewDate}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm text-slate-500">{patient.pendingReviews} pending reviews</span>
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

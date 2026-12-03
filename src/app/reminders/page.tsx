"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiClient, ApiError, Reminder } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Clock, Plus, Calendar, BellRing, X } from "lucide-react";
import { useRouter } from "next/navigation";

export default function RemindersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    const loadReminders = async () => {
      setLoading(true);
      try {
        const remote = await apiClient.listReminders();
        setReminders(remote);
        setErrorMessage(null);
      } catch (error) {
        setReminders([]);
        setErrorMessage((error as ApiError).message || "Unable to load medication reminders.");
      } finally {
        setLoading(false);
      }
    };

    loadReminders();
  }, [user, router]);

  if (!user) return null;

  const handleMarkTaken = async (id: string) => {
    try {
      await apiClient.markDoseTaken(id);
      setErrorMessage(null);
      setReminders((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: "completed" as const } : r))
      );
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to record the dose. Please try again.");
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const medicineName = (form.elements.namedItem("medicine") as HTMLInputElement).value;
    const dosage = (form.elements.namedItem("dosage") as HTMLInputElement).value;
    const time = (form.elements.namedItem("time") as HTMLInputElement).value;
    const frequency = (form.elements.namedItem("frequency") as HTMLInputElement).value;

    try {
      const created = await apiClient.createReminder({ medicineName, dosage, time, frequency });
      setReminders((prev) => [...prev, created]);
      setErrorMessage(null);
      setIsModalOpen(false);
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to create the reminder. Please try again.");
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Medication Reminders</h1>
          <p className="text-lg text-slate-600 mt-1">Track and manage your daily medication schedule.</p>
        </div>
        {errorMessage && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
            {errorMessage}
          </div>
        )}
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-5 h-5" /> Add Reminder
        </button>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Add New Reminder</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddReminder} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="medicine">Medicine Name</Label>
                <Input id="medicine" name="medicine" required placeholder="e.g. Paracetamol 650mg" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dosage">Dosage</Label>
                  <Input id="dosage" name="dosage" required placeholder="e.g. 1 tablet" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time">Time</Label>
                  <Input id="time" name="time" type="time" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="frequency">Frequency</Label>
                <Input id="frequency" name="frequency" required placeholder="e.g. Daily, As needed" />
              </div>
              <button type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors mt-4">
                Create Reminder
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b">
          <Calendar className="w-6 h-6 text-primary" />
          <h2 className="text-xl font-bold text-slate-800">Today&apos;s Schedule</h2>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-500">
            <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto mb-2" />
            Loading medication schedule...
          </div>
        ) : reminders.length === 0 ? (
          <div className="text-center py-12">
            <BellRing className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">No medication reminders</h3>
            <p className="text-slate-500">Add a reminder to stay on schedule.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reminders.map((r) => (
              <Card key={r.id} className={`transition-all duration-300 ${r.status === "completed" ? "opacity-60 bg-slate-50" : "hover:border-primary/50"}`}>
                <CardContent className="p-4 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
                    <div className="flex flex-col items-center justify-center w-20 h-20 rounded-2xl bg-slate-100 shrink-0">
                      <Clock className="w-4 h-4 mb-1 text-slate-400" />
                      <span className="text-base font-bold text-slate-700">{r.time.split(" ")[0] || r.time}</span>
                      <span className="text-xs text-slate-500">{r.time.split(" ")[1] || "AM"}</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-xl text-slate-900 mb-1">{r.medicineName}</h4>
                      <p className="text-slate-600">{r.dosage} • {r.frequency}</p>
                    </div>
                  </div>
                  <div className="w-full md:w-auto">
                    {r.status === "completed" ? (
                      <div className="flex items-center text-green-700 bg-green-50 px-4 py-2 rounded-full font-medium">
                        <CheckCircle2 className="w-5 h-5 mr-2" /> Completed
                      </div>
                    ) : (
                      <button
                        onClick={() => handleMarkTaken(r.id)}
                        className={`w-full md:w-auto px-8 py-2.5 rounded-xl font-semibold transition-colors ${r.status === "pending" ? "bg-primary text-white hover:bg-primary/90" : "border border-slate-300 text-slate-700 hover:bg-slate-100"}`}
                      >
                        Mark as Taken
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

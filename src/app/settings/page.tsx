"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { AccessibilityControls } from "@/components/layout/AccessibilityControls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ApiError, apiClient, UserSettings } from "@/lib/api-client";
import { ArrowLeft, User, Shield, Bell, Loader2, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SettingsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [section, setSection] = useState<"accessibility" | "notifications" | "privacy">("accessibility");
  const [preferences, setPreferences] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    apiClient.getUserSettings()
      .then(setPreferences)
      .catch((error: ApiError) => setErrorMessage(error.message || "Unable to load settings."))
      .finally(() => setLoading(false));
  }, [user, router]);

  if (!user) return null;

  const updatePreference = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    setPreferences((current) => current ? { ...current, [key]: value } : current);
    setSaved(false);
  };

  const savePreferences = async () => {
    if (!preferences) return;
    try {
      setSaving(true);
      setErrorMessage("");
      setSaved(false);
      const updated = await apiClient.updateUserSettings(preferences);
      setPreferences(updated);
      setSaved(true);
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: keyof UserSettings, label: string, description: string) => (
    <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
      <span>
        <span className="block font-semibold text-slate-900">{label}</span>
        <span className="mt-1 block text-sm text-slate-600">{description}</span>
      </span>
      <input
        aria-label={label}
        type="checkbox"
        checked={Boolean(preferences?.[key])}
        onChange={(event) => updatePreference(key, event.target.checked as UserSettings[typeof key])}
        className="mt-1 h-5 w-5 accent-blue-600"
      />
    </label>
  );

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-4 text-slate-500">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back
      </Button>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
        <p className="text-lg text-slate-600">Manage your account and preferences.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-2">
          <Button variant="ghost" onClick={() => setSection("accessibility")} className={`w-full justify-start font-medium ${section === "accessibility" ? "bg-primary/10 text-primary" : "text-slate-600"}`}>
            <User className="w-5 h-5 mr-3" /> Accessibility & Display
          </Button>
          <Button variant="ghost" onClick={() => setSection("notifications")} className={`w-full justify-start font-medium ${section === "notifications" ? "bg-primary/10 text-primary" : "text-slate-600"}`}>
            <Bell className="w-5 h-5 mr-3" /> Notifications
          </Button>
          <Button variant="ghost" onClick={() => setSection("privacy")} className={`w-full justify-start font-medium ${section === "privacy" ? "bg-primary/10 text-primary" : "text-slate-600"}`}>
            <Shield className="w-5 h-5 mr-3" /> Privacy & Security
          </Button>
        </div>
        
        <div className="md:col-span-2 space-y-6">
          {section === "accessibility" ? (
            <Card>
              <CardHeader>
                <CardTitle>Accessibility Settings</CardTitle>
                <CardDescription>
                  Customize the display to make MediScan AI easier to read and use. These settings apply immediately to all screens.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AccessibilityControls />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{section === "notifications" ? "Notification Preferences" : "Privacy & Security"}</CardTitle>
                <CardDescription>
                  {section === "notifications"
                    ? "Choose which account and care updates you want to receive."
                    : "Control how your health information is used for care features and insights."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loading ? (
                  <div className="flex items-center gap-2 py-6 text-slate-600"><Loader2 className="h-5 w-5 animate-spin" /> Loading preferences...</div>
                ) : preferences ? (
                  <>
                    {section === "notifications" ? (
                      <>
                        {toggle("notifications_enabled", "Enable notifications", "Master switch for optional account notifications.")}
                        {toggle("medication_reminders", "Medication reminders", "Receive reminders about scheduled doses.")}
                        {toggle("prescription_updates", "Prescription updates", "Get updates when prescription analysis or review changes.")}
                        {toggle("security_alerts", "Security alerts", "Receive important account security notifications.")}
                      </>
                    ) : (
                      <>
                        {toggle("share_health_data", "Share health data for care", "Allow your health information to be used by care features connected to your account.")}
                        {toggle("personalized_insights", "Personalized health insights", "Use your account's health information to provide personalized insights.")}
                        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                          These preferences control app behavior only; they do not change legal consent or access permissions granted elsewhere.
                        </p>
                      </>
                    )}
                    <Button onClick={savePreferences} disabled={saving} className="mt-2">
                      {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      {saving ? "Saving..." : "Save Preferences"}
                    </Button>
                    {saved && <p role="status" className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Preferences saved.</p>}
                  </>
                ) : (
                  <p className="text-slate-600">Preferences are unavailable until the settings service can be reached.</p>
                )}
                {errorMessage && <p role="alert" className="text-sm font-medium text-red-700">{errorMessage}</p>}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

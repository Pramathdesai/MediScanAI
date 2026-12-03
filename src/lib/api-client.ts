// Centralized API Client for MediScan AI

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export interface ApiError {
  message: string;
  status: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "patient" | "doctor" | null;
  avatarUrl?: string;
  is_verified?: boolean;
}

export interface PatientProfile extends User {
  role: "patient";
  age?: number | null;
  phone?: string;
  emergencyContact?: string;
  bloodGroup?: string;
  allergies?: string;
  address?: string;
  chronicConditions?: string;
  accessibility_preferences?: {
    highContrast?: boolean;
    textSize?: "normal" | "large" | "xlarge";
  };
}

export interface DoctorProfile extends User {
  role: "doctor";
  phone?: string;
  specialization?: string;
  registrationNumber?: string;
  clinic?: string;
  consultationHours?: string;
  is_verified?: boolean;
}

export interface UserSettings {
  accessibility_preferences: {
    highContrast?: boolean;
    textSize?: "normal" | "large" | "xlarge";
  };
  notifications_enabled: boolean;
  medication_reminders: boolean;
  prescription_updates: boolean;
  security_alerts: boolean;
  share_health_data: boolean;
  personalized_insights: boolean;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  purpose: string;
  composition: string;
  precautions: string[];
  sideEffects: string[];
  sourceProvenance?: string;
  isVerified?: boolean;
  referencePrice?: number | null;
  manufacturerName?: string | null;
  packSizeLabel?: string | null;
  isDiscontinued?: boolean;
  datasetSubstitutes?: string[];
  therapeuticClass?: string | null;
}

export interface ExtractedMedicine extends Medicine {
  dosage: string;
  frequency: string;
  timing: string;
  instructions: string;
  confidence: number;
  uncertainty_status?: string;
  verification_status?: string;
  verified_name?: string;
  verified_dosage?: string;
  verified_frequency?: string;
  verified_instructions?: string;
  evidence?: Record<string, unknown>;
}

export interface Prescription {
  id: string;
  patientId: string;
  doctorId?: string;
  doctorName: string;
  date: string;
  status: string; // analyzed, verified, pending, queued, failed
  imageUrl: string;
  medicines: ExtractedMedicine[];
  warnings?: string[];
}

export interface DoctorReview {
  id: string;
  patientId: string;
  patientName: string;
  date: string;
  status: string;
  medicineCount: number;
  imageUrl: string;
  medicines: ExtractedMedicine[];
}

export interface Reminder {
  id: string;
  medicineId?: string;
  medicineName: string;
  dosage: string;
  time: string;
  frequency: string;
  status: "completed" | "pending" | "upcoming";
}

export interface AdherenceSummary {
  total_scheduled: number;
  total_taken: number;
  total_skipped: number;
  total_missed: number;
  adherence_percentage: number;
  current_streak_days: number;
}

export interface PharmacyPrice {
  name: string;
  price: number;
  packSize: string;
  stock: string;
  sourceUrl?: string;
  isDemo: boolean;
}

export interface MedicineAlternative {
  name: string;
  manufacturer?: string | null;
  price?: number | null;
  match: string;
  isDemo: boolean;
}

export interface AnalysisJob {
  job_id: string;
  prescription_id: string;
  status: "queued" | "processing" | "completed" | "needs_review" | "failed";
  progress: number;
  current_step: string;
  result?: Prescription;
  error?: string;
}

export interface AssistantMessage {
  id: string;
  role: string;
  content: string;
  created_at?: string | null;
}

export interface AssistantConversation {
  id: string;
  title: string;
  created_at: string;
  messages: AssistantMessage[];
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  private getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("mediscan_access_token");
  }

  private setToken(token: string) {
    if (typeof window !== "undefined") {
      localStorage.setItem("mediscan_access_token", token);
    }
  }

  private clearToken() {
    if (typeof window !== "undefined") {
      localStorage.removeItem("mediscan_access_token");
      localStorage.removeItem("mediscan_refresh_token");
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
    const token = this.getToken();

    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (token && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    try {
      const response = await fetch(url, { ...options, headers });

      if (response.status === 401 && !endpoint.includes("/auth/")) {
        // Try refresh
        const refreshed = await this.tryRefreshToken();
        if (refreshed) {
          headers["Authorization"] = `Bearer ${this.getToken()}`;
          const retryRes = await fetch(url, { ...options, headers });
          if (retryRes.ok) return (await retryRes.json()) as T;
        }
        this.clearToken();
      }

      if (!response.ok) {
        let errorMsg = `Request failed with status ${response.status}`;
        try {
          const errData = await response.json();
          errorMsg = errData.detail || errData.message || errorMsg;
        } catch {}
        throw { message: errorMsg, status: response.status } as ApiError;
      }

      return (await response.json()) as T;
    } catch (err: unknown) {
      if ((err as ApiError)?.status) throw err;
      throw { message: (err as Error)?.message || "Network connection error", status: 0 } as ApiError;
    }
  }

  private async tryRefreshToken(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const refreshToken = localStorage.getItem("mediscan_refresh_token");
    if (!refreshToken) return false;

    try {
      const res = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (res.ok) {
        const data = await res.json();
        this.setToken(data.access_token);
        localStorage.setItem("mediscan_refresh_token", data.refresh_token);
        return true;
      }
    } catch {}
    return false;
  }

  // Auth Endpoints
  async login(email: string, password: string): Promise<{ access_token: string; user: User }> {
    const data = await this.request<{ access_token: string; refresh_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.access_token);
    if (typeof window !== "undefined") {
      localStorage.setItem("mediscan_refresh_token", data.refresh_token);
      localStorage.setItem("mediscan_role", data.user.role || "");
    }
    return data;
  }

  async register(name: string, email: string, password: string, role: string, registrationNumber?: string): Promise<{ access_token: string; user: User }> {
    const data = await this.request<{ access_token: string; refresh_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role, registration_number: registrationNumber }),
    });
    this.setToken(data.access_token);
    if (typeof window !== "undefined") {
      localStorage.setItem("mediscan_refresh_token", data.refresh_token);
      localStorage.setItem("mediscan_role", data.user.role || "");
    }
    return data;
  }

  async logout(): Promise<void> {
    try {
      const refreshToken = typeof window !== "undefined" ? localStorage.getItem("mediscan_refresh_token") : null;
      await this.request("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    } catch {}
    this.clearToken();
  }

  async getMe(): Promise<User> {
    return this.request<User>("/auth/me");
  }

  // Profile Endpoints
  async getPatientProfile(): Promise<PatientProfile> {
    return this.request<PatientProfile>("/patients/me");
  }

  async updatePatientProfile(data: Partial<PatientProfile>): Promise<PatientProfile> {
    return this.request<PatientProfile>("/patients/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async getDoctorProfile(): Promise<DoctorProfile> {
    return this.request<DoctorProfile>("/doctors/me");
  }

  async updateDoctorProfile(data: Partial<DoctorProfile>): Promise<DoctorProfile> {
    return this.request<DoctorProfile>("/doctors/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async getUserSettings(): Promise<UserSettings> {
    return this.request<UserSettings>("/settings/");
  }

  async updateUserSettings(data: Partial<UserSettings>): Promise<UserSettings> {
    return this.request<UserSettings>("/settings/", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async getDoctorStats(): Promise<{ totalPatients: number; pendingReviews: number; verified: number; todayScans: number }> {
    return this.request("/doctor/stats");
  }

  // Prescriptions Endpoints
  async uploadPrescription(file: File): Promise<Prescription> {
    const formData = new FormData();
    formData.append("file", file);
    return this.request<Prescription>("/prescriptions", {
      method: "POST",
      body: formData,
    });
  }

  async startAnalysis(prescriptionId: string): Promise<AnalysisJob> {
    return this.request<AnalysisJob>(`/prescriptions/${prescriptionId}/analyze`, {
      method: "POST",
    });
  }

  async getJobStatus(jobId: string): Promise<AnalysisJob> {
    return this.request<AnalysisJob>(`/prescriptions/jobs/${jobId}`);
  }

  async listPrescriptions(): Promise<Prescription[]> {
    return this.request<Prescription[]>("/prescriptions");
  }

  async getPrescription(id: string): Promise<Prescription> {
    return this.request<Prescription>(`/prescriptions/${id}`);
  }

  getOriginalImageUrl(prescriptionId: string): string {
    return `${this.baseUrl}/prescriptions/${prescriptionId}/original`;
  }

  async getPrescriptionImage(prescriptionId: string): Promise<Blob> {
    const url = `${this.baseUrl}/prescriptions/${encodeURIComponent(prescriptionId)}/original`;
    const headers: Record<string, string> = {};
    const token = this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      let response = await fetch(url, { headers });
      if (response.status === 401) {
        if (await this.tryRefreshToken()) {
          const refreshedToken = this.getToken();
          if (refreshedToken) headers.Authorization = `Bearer ${refreshedToken}`;
          response = await fetch(url, { headers });
        } else {
          this.clearToken();
        }
      }
      if (!response.ok) {
        let message = `Request failed with status ${response.status}`;
        try {
          const data = await response.json();
          message = data.detail || data.message || message;
        } catch {
          // The response may not contain JSON, so retain the HTTP status message.
        }
        throw { message, status: response.status } as ApiError;
      }
      return await response.blob();
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && "status" in error) throw error;
      throw { message: (error as Error)?.message || "Network connection error", status: 0 } as ApiError;
    }
  }

  // Medicines Endpoints
  async listMedicines(search = "", limit = 50, offset = 0): Promise<Medicine[]> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (search.trim()) params.set("search", search.trim());
    return this.request<Medicine[]>(`/medicines?${params.toString()}`);
  }

  async getMedicine(id: string): Promise<Medicine> {
    return this.request<Medicine>(`/medicines/${id}`);
  }

  async getMedicinePrices(id: string): Promise<PharmacyPrice[]> {
    return this.request<PharmacyPrice[]>(`/medicines/${id}/prices`);
  }

  async getMedicineAlternatives(id: string): Promise<MedicineAlternative[]> {
    return this.request<MedicineAlternative[]>(`/medicines/${id}/alternatives`);
  }

  // Reminders Endpoints
  async listReminders(): Promise<Reminder[]> {
    return this.request<Reminder[]>("/reminders");
  }

  async createReminder(reminder: { medicineName: string; dosage: string; time: string; frequency: string }): Promise<Reminder> {
    return this.request<Reminder>("/reminders", {
      method: "POST",
      body: JSON.stringify(reminder),
    });
  }

  async markDoseTaken(reminderId: string, scheduledDate?: string): Promise<void> {
    const date = scheduledDate || new Date().toISOString().split("T")[0];
    await this.request(`/reminders/${reminderId}/events`, {
      method: "POST",
      body: JSON.stringify({ scheduled_date: date, status: "taken" }),
    });
  }

  async getAdherenceSummary(): Promise<AdherenceSummary> {
    return this.request<AdherenceSummary>("/reminders/adherence/summary");
  }

  // Doctor Review Endpoints
  async listDoctorReviews(): Promise<DoctorReview[]> {
    return this.request<DoctorReview[]>("/doctor/reviews");
  }

  async getDoctorReview(prescriptionId: string): Promise<DoctorReview> {
    return this.request<DoctorReview>(`/doctor/reviews/${prescriptionId}`);
  }

  async correctMedicineField(prescriptionId: string, medicineId: string, corrections: { name?: string; dosage?: string; frequency?: string; instructions?: string }): Promise<void> {
    await this.request(`/doctor/reviews/${prescriptionId}/medicines/${medicineId}`, {
      method: "PATCH",
      body: JSON.stringify(corrections),
    });
  }

  async verifyPrescription(prescriptionId: string, notes?: string): Promise<void> {
    await this.request(`/doctor/reviews/${prescriptionId}/verify`, {
      method: "POST",
      body: JSON.stringify({ decision: "verified", review_notes: notes }),
    });
  }

  async flagPrescription(prescriptionId: string, notes?: string): Promise<void> {
    await this.request(`/doctor/reviews/${prescriptionId}/flag`, {
      method: "POST",
      body: JSON.stringify({ decision: "flagged", review_notes: notes }),
    });
  }

  // Assistant Endpoints
  async listAssistantConversations(): Promise<AssistantConversation[]> {
    return this.request<AssistantConversation[]>("/assistant/conversations");
  }

  async createAssistantConversation(): Promise<AssistantConversation> {
    return this.request<AssistantConversation>("/assistant/conversations", {
      method: "POST",
    });
  }

  async sendAssistantConversationMessage(
    conversationId: string,
    content: string
  ): Promise<AssistantMessage> {
    return this.request<AssistantMessage>(
      `/assistant/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
      }
    );
  }

  async sendAssistantMessage(content: string): Promise<{ id: string; role: string; content: string }> {
    return this.request<{ id: string; role: string; content: string }>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);

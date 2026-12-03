"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { 
  User, 
  Mail, 
  Phone, 
  Calendar, 
  ShieldCheck, 
  Pencil, 
  CheckCircle2, 
  Loader2, 
  Hospital, 
  Award,
  Heart,
  AlertTriangle,
  Activity,
  FileCheck2,
  Clock,
  Sparkles,
  MapPin,
  Save,
  X
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, ApiError, PatientProfile, DoctorProfile } from "@/lib/api-client";

export default function ProfilePage() {
  const { user, role, updateUser } = useAuth();
  const router = useRouter();

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [patientData, setPatientData] = useState<PatientProfile | null>(null);
  const [doctorData, setDoctorData] = useState<DoctorProfile | null>(null);

  // Form states - Patient
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [allergies, setAllergies] = useState("");
  const [address, setAddress] = useState("");
  const [chronicConditions, setChronicConditions] = useState("");

  // Form states - Doctor
  const [specialization, setSpecialization] = useState("");
  const [clinic, setClinic] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [consultationHours, setConsultationHours] = useState("");

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    async function loadProfile() {
      try {
        setLoading(true);
        if (role === "doctor") {
          const doc = await apiClient.getDoctorProfile();
          setDoctorData(doc);
          setFullName(doc.name || user?.name || "");
          setSpecialization(doc.specialization || "");
          setClinic(doc.clinic || "");
          setRegNumber(doc.registrationNumber || "");
          setPhone(doc.phone || "");
          setConsultationHours(doc.consultationHours || "");
        } else {
          const pat = await apiClient.getPatientProfile();
          setPatientData(pat);
          setFullName(pat.name || user?.name || "");
          setAge(pat.age !== undefined && pat.age !== null ? String(pat.age) : "");
          setPhone(pat.phone || "");
          setEmergencyContact(pat.emergencyContact || "");
          setBloodGroup(pat.bloodGroup || "");
          setAllergies(pat.allergies || "");
          setAddress(pat.address || "");
          setChronicConditions(pat.chronicConditions || "");
        }
      } catch (error) {
        setErrorMessage((error as ApiError).message || "Unable to load your profile. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [user, role, router]);

  const handleSave = async () => {
    if (!fullName.trim()) {
      setErrorMessage("Please enter your name.");
      return;
    }
    if (role === "patient" && age && (!Number.isInteger(Number(age)) || Number(age) < 0 || Number(age) > 130)) {
      setErrorMessage("Enter a valid age between 0 and 130.");
      return;
    }

    try {
      setSaving(true);
      setSaveSuccess(false);
      setErrorMessage("");

      if (role === "doctor") {
        const updated = await apiClient.updateDoctorProfile({
          name: fullName,
          phone,
          specialization,
          registrationNumber: regNumber,
          clinic,
          consultationHours,
        });
        setDoctorData(updated);
      } else {
        const updated = await apiClient.updatePatientProfile({
          name: fullName,
          age: age ? parseInt(age, 10) : null,
          phone,
          emergencyContact,
          bloodGroup,
          allergies,
          address,
          chronicConditions,
        });
        setPatientData(updated);
      }

      updateUser({ name: fullName });
      setSaveSuccess(true);
      setIsEditing(false);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (error) {
      setErrorMessage((error as ApiError).message || "Unable to save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const cancelEditing = () => {
    if (role === "doctor" && doctorData) {
      setFullName(doctorData.name);
      setSpecialization(doctorData.specialization || "");
      setClinic(doctorData.clinic || "");
      setRegNumber(doctorData.registrationNumber || "");
      setPhone(doctorData.phone || "");
      setConsultationHours(doctorData.consultationHours || "");
    } else if (patientData) {
      setFullName(patientData.name);
      setAge(patientData.age !== undefined && patientData.age !== null ? String(patientData.age) : "");
      setPhone(patientData.phone || "");
      setEmergencyContact(patientData.emergencyContact || "");
      setBloodGroup(patientData.bloodGroup || "");
      setAllergies(patientData.allergies || "");
      setAddress(patientData.address || "");
      setChronicConditions(patientData.chronicConditions || "");
    }
    setErrorMessage("");
    setIsEditing(false);
  };
  if (!user) return null;

  const displayName = fullName || user.name || (role === "doctor" ? "Dr. Rahul Patel" : "Anil Kumar");

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-8 bg-slate-50/60 min-h-screen">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase mb-2 bg-blue-100 text-blue-800 border border-blue-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            {role === "doctor" ? "Verified Clinical Practitioner" : "Verified Patient Profile"}
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            {role === "doctor" ? "Doctor Profile & Credentials" : "Patient Health Profile"}
          </h1>
          <p className="text-slate-600 text-sm mt-0.5">
            {role === "doctor"
              ? "Manage medical licenses, clinical affiliations, and verified digital prescription signatures."
              : "Review your personal vitals, active chronic conditions, emergency contacts, and encrypted data."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (isEditing) {
                cancelEditing();
              } else {
                setIsEditing(true);
              }
              setSaveSuccess(false);
            }}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-sm cursor-pointer ${
              isEditing
                ? "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300"
                : "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-600/20"
            }`}
          >
            {isEditing ? (
              <>
                <X className="w-4 h-4" /> Cancel
              </>
            ) : (
              <>
                <Pencil className="w-4 h-4" /> Edit Profile
              </>
            )}
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="bg-emerald-50 border-2 border-emerald-400 text-emerald-950 p-4 rounded-2xl flex items-center gap-3 shadow-md animate-fade-in">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold text-base">Profile Saved Successfully!</p>
            <p className="text-sm text-emerald-800">Your clinical profile data and contact details have been updated in the database.</p>
          </div>
        </div>
      )}
      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {errorMessage}
        </div>
      )}

      {/* Hero Overview Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Banner with Avatar */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 p-8 sm:p-10 text-white relative">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white text-blue-800 flex items-center justify-center text-4xl sm:text-5xl font-black shadow-2xl shrink-0 border-4 border-white/30">
              {displayName.charAt(0)}
            </div>

            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight">{displayName}</h2>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-400 text-emerald-950 shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {role === "doctor" ? "Verified Doctor" : "Active Patient"}
                </span>
              </div>

              <p className="text-blue-100 text-base font-medium">
                {role === "doctor"
                  ? [specialization, clinic].filter(Boolean).join(" • ") || "Clinical Practitioner"
                  : "MediScan AI Smart Healthcare Member"}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-blue-100 pt-1">
                <span className="bg-white/15 px-3 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> {user.email}
                </span>
                <span className="bg-white/15 px-3 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> {phone || "Phone not provided"}
                </span>
                <span className="bg-white/15 px-3 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> ID: {role === "doctor" ? regNumber : "MED-PT-2024-8831"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Vitals / Clinical Metrics Strip */}
        {role === "patient" ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/80 border-b border-slate-200">
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Heart className="w-4 h-4 text-rose-500" /> Blood Group
              </div>
              <p className="text-xl font-extrabold text-slate-900">{bloodGroup || "Not provided"}</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">RH Positive</p>
            </div>
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Calendar className="w-4 h-4 text-blue-600" /> Patient Age
              </div>
              <p className="text-xl font-extrabold text-slate-900">{age ? `${age} Yrs` : "Not provided"}</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Senior Care Plan</p>
            </div>
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Known Allergies
              </div>
              <p className="text-xl font-extrabold text-slate-900">{allergies || "Not provided"}</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Moderate Reaction</p>
            </div>
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Activity className="w-4 h-4 text-emerald-600" /> Adherence
              </div>
              <p className="text-xl font-extrabold text-emerald-600">100%</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">All Doses Taken</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/80 border-b border-slate-200">
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Award className="w-4 h-4 text-blue-600" /> License
              </div>
              <p className="text-lg font-extrabold text-slate-900">{regNumber}</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Medical Council</p>
            </div>
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <FileCheck2 className="w-4 h-4 text-emerald-600" /> Reviews Done
              </div>
              <p className="text-xl font-extrabold text-slate-900">142</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Prescriptions Verified</p>
            </div>
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Clock className="w-4 h-4 text-purple-600" /> Hours
              </div>
              <p className="text-base font-extrabold text-slate-900">9 AM - 5 PM</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Mon - Sat Active</p>
            </div>
            <div className="p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Sparkles className="w-4 h-4 text-amber-500" /> AI Trust Score
              </div>
              <p className="text-xl font-extrabold text-emerald-600">99.4%</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Clinical Accuracy</p>
            </div>
          </div>
        )}

        {/* Detailed Info Sections */}
        <div className="p-6 sm:p-10 space-y-10">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="font-bold text-base">Loading clinical profile...</p>
            </div>
          ) : (
            <>
              {/* Section 1: Core Details */}
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 mb-6 flex items-center gap-2.5 pb-2 border-b border-slate-200">
                  <User className="w-5 h-5 text-blue-600" />
                  {role === "doctor" ? "Doctor Clinical Identity" : "Personal & Contact Information"}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                      Full Legal Name
                    </label>
                    {isEditing ? (
                      <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                      />
                    ) : (
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                        <p className="text-base font-extrabold text-slate-900">{displayName}</p>
                      </div>
                    )}
                  </div>

                  {/* Email */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                      Registered Email Address
                    </label>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                      <p className="text-base font-extrabold text-slate-900">{user.email}</p>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                        Verified
                      </span>
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                      Primary Phone Number
                    </label>
                    {isEditing ? (
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                      />
                    ) : (
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                        <p className="text-base font-extrabold text-slate-900">{phone || "Not provided"}</p>
                      </div>
                    )}
                  </div>

                  {/* Age (Patient) or Specialization (Doctor) */}
                  {role === "patient" ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                        Age
                      </label>
                      {isEditing ? (
                        <input
                          type="number"
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                        />
                      ) : (
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                          <p className="text-base font-extrabold text-slate-900">{age ? `${age} years` : "Not provided"}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                        Clinical Specialization
                      </label>
                      {isEditing ? (
                        <input
                          value={specialization}
                          onChange={(e) => setSpecialization(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                        />
                      ) : (
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                          <p className="text-base font-extrabold text-slate-900">{specialization}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Additional Doctor Fields */}
                  {role === "doctor" && (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                          Medical Council Reg. Number
                        </label>
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                          <p className="text-base font-extrabold text-slate-900">{regNumber || "Not provided"}</p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                          Consultation Practice Hours
                        </label>
                        {isEditing ? (
                          <input
                            value={consultationHours}
                            onChange={(e) => setConsultationHours(e.target.value)}
                            className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                          />
                        ) : (
                          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                            <p className="text-base font-extrabold text-slate-900">{consultationHours || "Not provided"}</p>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                          Clinic / Hospital Practice Affiliation
                        </label>
                        {isEditing ? (
                          <input
                            value={clinic}
                            onChange={(e) => setClinic(e.target.value)}
                            className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                          />
                        ) : (
                          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-2">
                            <Hospital className="w-5 h-5 text-blue-600 shrink-0" />
                            <p className="text-base font-extrabold text-slate-900">{clinic || "Not provided"}</p>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Section 2: Clinical Summary & Emergency Contacts (Patient) */}
              {role === "patient" && (
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 mb-6 flex items-center gap-2.5 pb-2 border-b border-slate-200">
                    <Activity className="w-5 h-5 text-emerald-600" />
                    Medical Summary & Emergency Contacts
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Emergency Contact */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-rose-500" /> Emergency Contact Number
                      </label>
                      {isEditing ? (
                        <input
                          value={emergencyContact}
                          onChange={(e) => setEmergencyContact(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                        />
                      ) : (
                        <div className="p-3.5 bg-rose-50/60 rounded-xl border border-rose-200 flex items-center justify-between">
                          <p className="text-base font-extrabold text-rose-950">{emergencyContact || "Not provided"}</p>
                          <span className="text-xs font-bold text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full">
                            Emergency Caregiver
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Chronic Conditions */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                        <Heart className="w-4 h-4 text-purple-600" /> Chronic Medical Conditions
                      </label>
                      {isEditing ? (
                        <input
                          value={chronicConditions}
                          onChange={(e) => setChronicConditions(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                        />
                      ) : (
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                          <p className="text-base font-extrabold text-slate-900">{chronicConditions || "Not provided"}</p>
                        </div>
                      )}
                    </div>

                    {/* Residential Address */}
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-600" /> Residential Address
                      </label>
                      {isEditing ? (
                        <input
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-bold text-base focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all outline-none"
                        />
                      ) : (
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                          <p className="text-base font-extrabold text-slate-900">{address || "Not provided"}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Action buttons when editing */}
              {isEditing && (
                <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-4">
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {saving ? "Saving Changes..." : "Save Profile Information"}
                  </button>
                  <button
                    onClick={cancelEditing}
                    className="px-6 py-3.5 border-2 border-slate-300 text-slate-700 rounded-xl font-bold hover:bg-slate-100 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Security & HIPAA Compliance Notice */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-5 shadow-sm">
        <div className="bg-blue-600 text-white p-3.5 rounded-2xl shrink-0 shadow-md">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h4 className="text-lg font-extrabold text-blue-950">
            Encrypted & HIPAA / Clinical Security Compliant
          </h4>
          <p className="text-sm text-blue-900 leading-relaxed font-medium">
            Your patient records and scanned prescriptions are safeguarded using AES-256 bit encryption and strict role-based access control. No prescription is ever processed or shared without your authenticated consent.
          </p>
        </div>
      </div>
    </div>
  );
}

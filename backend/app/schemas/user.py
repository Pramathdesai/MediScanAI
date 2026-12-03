from typing import Optional, Dict, Any
from pydantic import BaseModel, Field


class PatientProfileResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str = "patient"
    age: Optional[int] = None
    phone: Optional[str] = None
    emergencyContact: Optional[str] = None
    avatarUrl: Optional[str] = None
    bloodGroup: Optional[str] = None
    allergies: Optional[str] = None
    address: Optional[str] = None
    chronicConditions: Optional[str] = None
    accessibility_preferences: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True


class DoctorProfileResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str = "doctor"
    specialization: Optional[str] = "General Physician"
    registrationNumber: Optional[str] = None
    clinic: Optional[str] = None
    phone: Optional[str] = None
    consultationHours: Optional[str] = None
    avatarUrl: Optional[str] = None
    is_verified: bool = False

    class Config:
        from_attributes = True


class PatientProfileUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    phone: Optional[str] = None
    emergencyContact: Optional[str] = None
    bloodGroup: Optional[str] = None
    allergies: Optional[str] = None
    address: Optional[str] = None
    chronicConditions: Optional[str] = None
    accessibility_preferences: Optional[Dict[str, Any]] = None


class DoctorProfileUpdate(BaseModel):
    name: Optional[str] = None
    specialization: Optional[str] = None
    registrationNumber: Optional[str] = None
    clinic: Optional[str] = None
    phone: Optional[str] = None
    consultationHours: Optional[str] = None

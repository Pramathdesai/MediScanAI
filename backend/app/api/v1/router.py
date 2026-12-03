from fastapi import APIRouter
from backend.app.api.v1.endpoints import (
    auth,
    patients,
    doctors,
    prescriptions,
    medicines,
    reminders,
    assistant,
    doctor_review,
    notifications,
    settings as settings_endpoint,
    system,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(patients.router, prefix="/patients", tags=["Patients"])
api_router.include_router(doctors.router, prefix="/doctors", tags=["Doctors"])
api_router.include_router(prescriptions.router, prefix="/prescriptions", tags=["Prescriptions"])
api_router.include_router(medicines.router, prefix="/medicines", tags=["Medicines"])
api_router.include_router(reminders.router, prefix="/reminders", tags=["Reminders"])
api_router.include_router(assistant.router, prefix="/assistant", tags=["Assistant"])
api_router.include_router(doctor_review.router, prefix="/doctor", tags=["Doctor Review"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(settings_endpoint.router, prefix="/settings", tags=["Settings"])
api_router.include_router(system.router, prefix="/system", tags=["System"])

from typing import List, Optional
from pydantic import BaseModel


class MedicineResponse(BaseModel):
    id: str
    name: str
    genericName: str
    purpose: str
    composition: str
    precautions: List[str] = []
    sideEffects: List[str] = []
    sourceProvenance: Optional[str] = None
    isVerified: bool = False
    referencePrice: Optional[float] = None
    manufacturerName: Optional[str] = None
    packSizeLabel: Optional[str] = None
    isDiscontinued: bool = False
    datasetSubstitutes: List[str] = []
    therapeuticClass: Optional[str] = None

    class Config:
        from_attributes = True


class MedicinePriceResponse(BaseModel):
    name: str  # Pharmacy name
    price: float
    packSize: str
    stock: str
    sourceUrl: Optional[str] = None
    isDemo: bool = True

    class Config:
        from_attributes = True


class MedicineAlternativeResponse(BaseModel):
    name: str
    manufacturer: Optional[str] = None
    price: Optional[float] = None
    match: str
    isDemo: bool = False

    class Config:
        from_attributes = True

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.schemas.medicine import (
    MedicineAlternativeResponse,
    MedicinePriceResponse,
    MedicineResponse,
)
from backend.app.services.medicine_service import medicine_service

router = APIRouter()


def _medicine_response(medicine) -> MedicineResponse:
    details = medicine.dataset_details
    return MedicineResponse(
        id=medicine.id,
        name=medicine.name,
        genericName=medicine.generic_name,
        purpose=medicine.purpose,
        composition=medicine.composition,
        precautions=medicine.precautions,
        sideEffects=medicine.side_effects,
        sourceProvenance=medicine.source_provenance,
        isVerified=medicine.is_verified,
        referencePrice=details.reference_price if details else None,
        manufacturerName=details.manufacturer_name if details else None,
        packSizeLabel=details.pack_size_label if details else None,
        isDiscontinued=details.is_discontinued if details else False,
        datasetSubstitutes=details.substitutes if details else [],
        therapeuticClass=details.therapeutic_class if details else None,
    )


@router.get("", response_model=List[MedicineResponse])
@router.get("/", response_model=List[MedicineResponse], include_in_schema=False)
async def list_medicines(
    search: Optional[str] = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    medicines = await medicine_service.get_all_medicines(
        db,
        search=search,
        limit=limit,
        offset=offset,
    )
    return [_medicine_response(medicine) for medicine in medicines]


@router.get("/{medicine_id}", response_model=MedicineResponse)
async def get_medicine(medicine_id: str, db: AsyncSession = Depends(get_db)):
    medicine = await medicine_service.get_medicine_by_id(db, medicine_id)
    if not medicine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medicine not found in catalog.",
        )
    return _medicine_response(medicine)


@router.get("/{medicine_id}/prices", response_model=List[MedicinePriceResponse])
async def get_medicine_prices(medicine_id: str, db: AsyncSession = Depends(get_db)):
    prices = await medicine_service.get_prices_for_medicine(db, medicine_id)
    return [
        MedicinePriceResponse(
            name=price.pharmacy_name,
            price=price.price,
            packSize=price.pack_size,
            stock=price.stock,
            sourceUrl=price.source_url,
            isDemo=price.is_demo,
        )
        for price in prices
    ]


@router.get("/{medicine_id}/alternatives", response_model=List[MedicineAlternativeResponse])
async def get_medicine_alternatives(
    medicine_id: str,
    db: AsyncSession = Depends(get_db),
):
    medicine = await medicine_service.get_medicine_by_id(db, medicine_id)
    if not medicine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medicine not found in catalog.",
        )
    if medicine.dataset_details:
        return [
            MedicineAlternativeResponse(
                name=name,
                match="Listed as a dataset substitute; clinical equivalence is not verified.",
                isDemo=False,
            )
            for name in medicine.dataset_details.substitutes
        ]

    alternatives = await medicine_service.get_alternatives_for_medicine(db, medicine_id)
    return [
        MedicineAlternativeResponse(
            name=alternative.alternative_name,
            manufacturer=alternative.manufacturer,
            price=alternative.price,
            match=alternative.match_type,
            isDemo=alternative.is_demo,
        )
        for alternative in alternatives
    ]

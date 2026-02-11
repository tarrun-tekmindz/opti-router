"""Staff listing and details endpoints."""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from api.dependencies import DataStore, get_data_store
from src.models import StaffListResponse, StaffResponse

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/staff", response_model=StaffListResponse)
async def list_staff(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    city: Optional[str] = None,
    data_store: DataStore = Depends(get_data_store),
):
    """List all staff members with optional filtering."""
    staff_list = data_store.staff

    # Apply filters
    if city:
        staff_list = [s for s in staff_list if s.city.lower() == city.lower()]

    total = len(staff_list)

    # Pagination
    start = (page - 1) * page_size
    end = start + page_size
    paginated_staff = staff_list[start:end]

    # Convert to response models
    staff_responses = []
    for s in paginated_staff:
        # Count assigned retailers
        assigned_count = sum(
            1 for r in data_store.retailers if r.current_staff_id == s.staff_id
        )

        staff_responses.append(
            StaffResponse(
                staff_id=s.staff_id,
                name=s.name,
                base_latitude=s.base_latitude,
                base_longitude=s.base_longitude,
                city=s.city,
                state=s.state,
                assigned_retailer_count=assigned_count,
                total_monthly_visits=0,  # Would be calculated from schedule
            )
        )

    return StaffListResponse(
        success=True, data=staff_responses, total=total, page=page, page_size=page_size
    )


@router.get("/staff/{staff_id}")
async def get_staff_detail(
    staff_id: str, data_store: DataStore = Depends(get_data_store)
):
    """Get single staff member with assigned retailer count."""
    staff = next((s for s in data_store.staff if s.staff_id == staff_id), None)

    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")

    # Count assigned retailers
    assigned_retailers = [
        r for r in data_store.retailers if r.current_staff_id == staff_id
    ]

    # Calculate monthly visits
    total_visits = sum(
        2 if r.retailer_class == "A" else (1 if r.retailer_class == "B" else 0.5)
        for r in assigned_retailers
    )

    return {
        "success": True,
        "data": {
            "staff_id": staff.staff_id,
            "name": staff.name,
            "base_latitude": staff.base_latitude,
            "base_longitude": staff.base_longitude,
            "city": staff.city,
            "state": staff.state,
            "assigned_retailer_count": len(assigned_retailers),
            "total_monthly_visits": round(total_visits, 1),
        },
    }

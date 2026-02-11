"""Retailer listing and details endpoints."""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from api.dependencies import DataStore, get_data_store
from src.models import RetailerListResponse, RetailerResponse

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/retailers", response_model=RetailerListResponse)
async def list_retailers(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    retailer_class: Optional[str] = None,
    city: Optional[str] = None,
    staff_id: Optional[str] = None,
    data_store: DataStore = Depends(get_data_store),
):
    """List all retailers with optional filtering."""
    retailers_list = data_store.retailers

    # Apply filters
    if retailer_class:
        retailers_list = [
            r
            for r in retailers_list
            if r.retailer_class.upper() == retailer_class.upper()
        ]

    if city:
        retailers_list = [r for r in retailers_list if r.city.lower() == city.lower()]

    if staff_id:
        retailers_list = [r for r in retailers_list if r.current_staff_id == staff_id]

    total = len(retailers_list)

    # Pagination
    start = (page - 1) * page_size
    end = start + page_size
    paginated_retailers = retailers_list[start:end]

    # Convert to response models
    retailer_responses = [
        RetailerResponse(
            retailer_id=r.retailer_id,
            name=r.name,
            latitude=r.latitude,
            longitude=r.longitude,
            retailer_class=r.retailer_class,
            city=r.city,
            state=r.state,
            current_staff_id=r.current_staff_id,
            assigned_staff_id=r.current_staff_id,
            distance_to_base_km=None,
        )
        for r in paginated_retailers
    ]

    return RetailerListResponse(
        success=True,
        data=retailer_responses,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/retailers/{retailer_id}")
async def get_retailer_detail(
    retailer_id: str, data_store: DataStore = Depends(get_data_store)
):
    """Get single retailer details."""
    retailer = next(
        (r for r in data_store.retailers if r.retailer_id == retailer_id), None
    )

    if not retailer:
        raise HTTPException(status_code=404, detail="Retailer not found")

    return {
        "success": True,
        "data": {
            "retailer_id": retailer.retailer_id,
            "name": retailer.name,
            "latitude": retailer.latitude,
            "longitude": retailer.longitude,
            "retailer_class": retailer.retailer_class,
            "city": retailer.city,
            "state": retailer.state,
            "current_staff_id": retailer.current_staff_id,
            "assigned_staff_id": retailer.current_staff_id,
        },
    }


@router.get("/map/retailers")
async def get_retailers_geojson(
    city: Optional[str] = None,
    retailer_class: Optional[str] = None,
    staff_id: Optional[str] = None,
    data_store: DataStore = Depends(get_data_store),
):
    """Get retailers as GeoJSON for map rendering."""
    retailers_list = data_store.retailers

    # Apply filters
    if retailer_class:
        retailers_list = [
            r
            for r in retailers_list
            if r.retailer_class.upper() == retailer_class.upper()
        ]

    if city:
        retailers_list = [r for r in retailers_list if r.city.lower() == city.lower()]

    if staff_id:
        retailers_list = [r for r in retailers_list if r.current_staff_id == staff_id]

    # Build GeoJSON FeatureCollection
    features = []
    for r in retailers_list:
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [r.longitude, r.latitude]},
                "properties": {
                    "retailer_id": r.retailer_id,
                    "name": r.name,
                    "class": r.retailer_class,
                    "city": r.city,
                    "state": r.state,
                    "staff_id": r.current_staff_id,
                },
            }
        )

    return {
        "success": True,
        "data": {"type": "FeatureCollection", "features": features},
        "total": len(features),
    }

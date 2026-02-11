"""Export endpoints for downloading tour plans."""

import io
import logging
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, StreamingResponse

from api.dependencies import DataStore, get_data_store
from src.export import TourPlanExporter
from src.pipeline import pipeline

logger = logging.getLogger(__name__)
router = APIRouter()

exporter = TourPlanExporter()


@router.get("/export/{run_id}/excel")
async def export_excel(run_id: str, data_store: DataStore = Depends(get_data_store)):
    """Download full tour plan as Excel file."""
    result = pipeline.get_result(run_id)

    if not result:
        raise HTTPException(status_code=404, detail="Run ID not found")

    if result.status != "completed":
        raise HTTPException(
            status_code=400,
            detail=f"Optimization not completed (status: {result.status})",
        )

    # Export to temporary file
    output_path = Path(f"/tmp/tour_plan_{run_id}.xlsx")

    exporter.export_to_excel(
        schedule=result.schedule,
        optimized_routes=result.optimized_routes,
        retailers=result.retailers,
        staff=result.staff,
        month=result.month,
        year=result.year,
        output_path=output_path,
    )

    return FileResponse(
        path=output_path,
        filename=f"tour_plan_{run_id}_{result.year}_{result.month:02d}.xlsx",
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


@router.get("/export/{run_id}/staff/{staff_id}")
async def export_staff_csv(
    run_id: str, staff_id: str, data_store: DataStore = Depends(get_data_store)
):
    """Download single staff tour plan as CSV."""
    result = pipeline.get_result(run_id)

    if not result:
        raise HTTPException(status_code=404, detail="Run ID not found")

    if result.status != "completed":
        raise HTTPException(
            status_code=400,
            detail=f"Optimization not completed (status: {result.status})",
        )

    # Check staff exists
    staff = next((s for s in result.staff if s.staff_id == staff_id), None)
    if not staff:
        raise HTTPException(status_code=404, detail="Staff ID not found")

    # Export to temporary file
    output_path = Path(f"/tmp/tour_plan_{run_id}_{staff_id}.csv")

    exporter.export_staff_csv(
        staff_id=staff_id,
        schedule=result.schedule,
        optimized_routes=result.optimized_routes,
        retailers=result.retailers,
        staff=result.staff,
        month=result.month,
        year=result.year,
        output_path=output_path,
    )

    return FileResponse(
        path=output_path,
        filename=f"tour_plan_{staff_id}_{result.year}_{result.month:02d}.csv",
        media_type="text/csv",
    )


@router.get("/export/{run_id}/all-staff-zip")
async def export_all_staff_zip(
    run_id: str, data_store: DataStore = Depends(get_data_store)
):
    """Download all staff tour plans as ZIP of CSVs."""
    result = pipeline.get_result(run_id)

    if not result:
        raise HTTPException(status_code=404, detail="Run ID not found")

    if result.status != "completed":
        raise HTTPException(
            status_code=400,
            detail=f"Optimization not completed (status: {result.status})",
        )

    # Generate ZIP
    zip_bytes = exporter.export_all_staff_zip(
        schedule=result.schedule,
        optimized_routes=result.optimized_routes,
        retailers=result.retailers,
        staff=result.staff,
        month=result.month,
        year=result.year,
    )

    return StreamingResponse(
        io.BytesIO(zip_bytes),
        media_type="application/zip",
        headers={
            "Content-Disposition": f"attachment; filename=tour_plans_{run_id}.zip"
        },
    )

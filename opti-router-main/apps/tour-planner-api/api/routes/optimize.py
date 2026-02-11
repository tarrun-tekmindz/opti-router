"""Optimization endpoints."""

import logging
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from api.dependencies import DataStore, get_data_store
from src.models import OptimizationRequest, OptimizationStatus
from src.pipeline import pipeline

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/optimize")
async def trigger_optimization(
    request: OptimizationRequest,
    background_tasks: BackgroundTasks,
    data_store: DataStore = Depends(get_data_store),
):
    """Trigger tour plan optimization.

    Returns immediately with run_id. Check status via /optimize/{run_id}/status.
    """
    if not data_store.retailers or not data_store.staff:
        raise HTTPException(
            status_code=400, detail="Please upload both retailers and staff data first"
        )

    # Start optimization in background
    def run_optimization():
        pipeline.run_optimization(
            retailers=data_store.retailers,
            staff=data_store.staff,
            month=request.month,
            year=request.year,
            max_visits_per_day=request.max_visits_per_day,
            max_distance_km=request.max_distance_km,
            road_factor=request.road_factor,
        )

    # Run synchronously for now (could be made async)
    result = pipeline.run_optimization(
        retailers=data_store.retailers,
        staff=data_store.staff,
        month=request.month,
        year=request.year,
        max_visits_per_day=request.max_visits_per_day,
        max_distance_km=request.max_distance_km,
        road_factor=request.road_factor,
    )

    # Store reference to result
    data_store.optimization_results[result.run_id] = {
        "month": request.month,
        "year": request.year,
    }

    return {
        "success": True,
        "run_id": result.run_id,
        "message": "Optimization started",
        "status": result.status,
    }


@router.get("/optimize/{run_id}/status", response_model=OptimizationStatus)
async def get_optimization_status(
    run_id: str, data_store: DataStore = Depends(get_data_store)
):
    """Get optimization run status and progress."""
    progress = pipeline.get_progress(run_id)

    if not progress:
        raise HTTPException(status_code=404, detail="Run ID not found")

    return OptimizationStatus(
        run_id=run_id,
        status=progress.status,
        progress=progress.progress,
        current_step=progress.current_step,
        error_message=progress.error_message,
    )


@router.get("/optimize/{run_id}/result")
async def get_optimization_result(
    run_id: str, data_store: DataStore = Depends(get_data_store)
):
    """Get complete optimization result."""
    result = pipeline.get_result(run_id)

    if not result:
        raise HTTPException(status_code=404, detail="Run ID not found")

    if result.status == "running":
        return {
            "success": True,
            "status": result.status,
            "message": "Optimization still in progress",
        }

    if result.status == "failed":
        return {
            "success": False,
            "status": result.status,
            "error": result.error_message,
        }

    # Build schedules
    schedules = []
    retailers_by_id = {r.retailer_id: r for r in result.retailers}
    staff_by_id = {s.staff_id: s for s in result.staff}

    scheduled_ids = set()
    total_visits = 0
    
    for staff_id, staff_schedule in result.schedule.items():
        staff = staff_by_id.get(staff_id)
        if not staff:
            continue

        days = []
        staff_total_distance: float = 0.0
        staff_total_visits: int = 0

        for day_num, retailer_ids_raw in staff_schedule.items():
            retailer_ids = list(retailer_ids_raw) if retailer_ids_raw else []
            if not retailer_ids:
                continue

            # Get route info
            route_info = result.optimized_routes.get(staff_id, {}).get(day_num, {})
            visit_order = list(route_info.get("visit_order", list(range(len(retailer_ids)))))
            cumulative_distances = list(route_info.get("cumulative_distances", [0.0] * len(retailer_ids)))
            day_distance = float(route_info.get("total_distance_km", 0.0))

            visits = []
            for i, order_idx in enumerate(visit_order):
                if order_idx >= len(retailer_ids):
                    continue

                rid = str(retailer_ids[order_idx])
                retailer = retailers_by_id.get(rid)
                if not retailer:
                    continue
                
                scheduled_ids.add(rid)
                visits.append({
                    "retailer_id": rid,
                    "retailer_name": retailer.name,
                    "retailer_class": retailer.retailer_class,
                    "order": i + 1,
                    "cumulative_distance": cumulative_distances[i],
                })

            if visits:
                days.append({
                    "day_number": day_num,
                    "date": f"{result.year}-{result.month:02d}-{day_num:02d}",
                    "visits": visits,
                    "total_distance": day_distance,
                })
                staff_total_distance += day_distance
                staff_total_visits += len(visits)
                total_visits += len(visits)

        schedules.append({
            "staff_id": staff_id,
            "staff_name": staff.name,
            "days": days,
            "total_visits": staff_total_visits,
            "total_distance": staff_total_distance,
        })

    # Calculate statistics
    total_retailers = len(result.retailers)
    served = len(scheduled_ids)
    
    # Class coverage
    class_counts = {"A": {"total": 0, "served": 0}, "B": {"total": 0, "served": 0}, "C": {"total": 0, "served": 0}}
    for r in result.retailers:
        if r.retailer_class in class_counts:
            class_counts[r.retailer_class]["total"] += 1
            if r.retailer_id in scheduled_ids:
                class_counts[r.retailer_class]["served"] += 1

    class_coverage = {
        "A": (class_counts["A"]["served"] / class_counts["A"]["total"] * 100) if class_counts["A"]["total"] > 0 else 0,
        "B": (class_counts["B"]["served"] / class_counts["B"]["total"] * 100) if class_counts["B"]["total"] > 0 else 0,
        "C": (class_counts["C"]["served"] / class_counts["C"]["total"] * 100) if class_counts["C"]["total"] > 0 else 0,
    }

    # Return completed result in the format expected by frontend
    return {
        "success": True,
        "run_id": result.run_id,
        "status": result.status,
        "month": result.month,
        "year": result.year,
        "created_at": result.completed_at.isoformat() if result.completed_at else datetime.now().isoformat(),
        "schedules": schedules,
        "stats": {
            "total_retailers": total_retailers,
            "total_staff": len(result.staff),
            "total_visits": total_visits,
            "coverage_percentage": (served / total_retailers * 100) if total_retailers > 0 else 0,
            "class_coverage": class_coverage
        },
    }

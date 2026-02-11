"""Pipeline orchestrator for the full optimization workflow."""

import logging
import uuid
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Callable, Optional

import config
from src.clustering import TerritoryClustering
from src.constraints import ConstraintValidator
from src.distance_matrix import DistanceMatrix
from src.export import TourPlanExporter
from src.models import RetailerBase, StaffBase
from src.route_optimizer import RouteOptimizer
from src.scheduler import MonthlyScheduler

logger = logging.getLogger(__name__)


@dataclass
class OptimizationProgress:
    """Track optimization progress."""

    run_id: str
    status: str = "pending"  # pending, running, completed, failed
    progress: int = 0  # 0-100
    current_step: str = ""
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


@dataclass
class OptimizationResult:
    """Complete optimization result."""

    run_id: str
    status: str
    month: int
    year: int
    retailers: list[RetailerBase] = field(default_factory=list)
    staff: list[StaffBase] = field(default_factory=list)
    assignments: dict[str, str] = field(default_factory=dict)
    schedule: dict[str, dict[int, list[str]]] = field(default_factory=dict)
    optimized_routes: dict[str, dict[int, dict]] = field(default_factory=dict)
    violations: list[dict] = field(default_factory=list)
    warnings: list[dict] = field(default_factory=list)
    unscheduled: list[tuple] = field(default_factory=list)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    error_message: Optional[str] = None


class OptimizationPipeline:
    """Orchestrate the full tour plan optimization workflow."""

    def __init__(self):
        """Initialize pipeline components."""
        self.distance_calc = DistanceMatrix()
        self.clustering = TerritoryClustering(self.distance_calc)
        self.scheduler = MonthlyScheduler(self.distance_calc)
        self.route_optimizer = RouteOptimizer(self.distance_calc)
        self.validator = ConstraintValidator()
        self.exporter = TourPlanExporter()

        # Progress tracking
        self.progress_store: dict[str, OptimizationProgress] = {}
        self.results_store: dict[str, OptimizationResult] = {}

    def run_optimization(
        self,
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        month: int,
        year: int,
        max_visits_per_day: int = None,
        max_distance_km: float = None,
        road_factor: float = None,
        progress_callback: Callable[[str, int, str], None] = None,
    ) -> OptimizationResult:
        """Run the complete optimization pipeline.

        Args:
            retailers: List of retailers
            staff: List of staff members
            month: Month number (1-12)
            year: Year
            max_visits_per_day: Override default max visits
            max_distance_km: Override default max distance
            road_factor: Override default road factor
            progress_callback: Optional callback(status, progress, step)

        Returns:
            OptimizationResult with complete results
        """
        run_id = str(uuid.uuid4())[:8]

        # Override config if provided
        if max_visits_per_day:
            config.MAX_VISITS_PER_DAY = max_visits_per_day
        if max_distance_km:
            config.MAX_DAILY_DISTANCE_KM = max_distance_km
        if road_factor:
            self.distance_calc.road_factor = road_factor

        # Initialize result
        result = OptimizationResult(
            run_id=run_id,
            status="running",
            month=month,
            year=year,
            retailers=retailers,
            staff=staff,
            started_at=datetime.now(),
        )

        # Initialize progress tracking
        progress = OptimizationProgress(run_id=run_id, status="running", started_at=datetime.now())
        self.progress_store[run_id] = progress
        self.results_store[run_id] = result

        try:
            # Step 1: Validate input data (5%)
            self._update_progress(progress, result, 5, "validating", progress_callback)
            is_valid, errors = self.validator.validate_retailer_data(retailers)
            if not is_valid:
                raise ValueError(f"Invalid retailer data: {errors}")

            is_valid, errors = self.validator.validate_staff_data(staff)
            if not is_valid:
                raise ValueError(f"Invalid staff data: {errors}")

            # Step 2: Territory assignment (25%)
            self._update_progress(progress, result, 25, "clustering", progress_callback)
            logger.info(
                f"Step 2/5: Assigning territories for {len(retailers)} retailers to {len(staff)} staff"
            )

            assignments = self.clustering.assign_territories(
                retailers=retailers, staff=staff, respect_existing=True
            )
            result.assignments = assignments

            logger.info(f"Territory assignment complete: {len(assignments)} retailers assigned")

            # Step 3: Monthly scheduling (50%)
            self._update_progress(progress, result, 50, "scheduling", progress_callback)
            logger.info("Step 3/5: Creating monthly schedule")

            schedule = self.scheduler.create_schedule(
                retailers=retailers,
                staff=staff,
                assignments=assignments,
                month=month,
                year=year,
            )
            result.schedule = schedule
            result.unscheduled = self.scheduler.unscheduled

            schedule_summary = self.scheduler.get_schedule_summary()
            logger.info(f"Scheduling complete: {schedule_summary}")

            # Step 4: Route optimization (75%)
            self._update_progress(progress, result, 75, "optimizing_routes", progress_callback)
            logger.info("Step 4/5: Optimizing daily routes")

            optimized_routes = self._optimize_all_routes(retailers, staff, schedule)
            result.optimized_routes = optimized_routes

            logger.info("Route optimization complete")

            # Step 5: Validation (90%)
            self._update_progress(progress, result, 90, "validating", progress_callback)
            logger.info("Step 5/5: Validating final schedule")

            is_valid, violations, warnings = self.validator.validate_schedule(
                schedule=schedule,
                retailers=retailers,
                staff=staff,
                assignments=assignments,
            )
            result.violations = violations
            result.warnings = warnings

            # Mark as completed
            result.status = "completed"
            result.completed_at = datetime.now()
            progress.status = "completed"
            progress.completed_at = datetime.now()

            self._update_progress(progress, result, 100, "completed", progress_callback)

            logger.info(f"Optimization complete for run {run_id}")
            logger.info(f"  Total retailers: {len(retailers)}")
            logger.info(f"  Total staff: {len(staff)}")
            logger.info(f"  Violations: {len(violations)}")
            logger.info(f"  Warnings: {len(warnings)}")

        except Exception as e:
            logger.exception(f"Optimization failed for run {run_id}")
            result.status = "failed"
            result.error_message = str(e)
            progress.status = "failed"
            progress.error_message = str(e)
            self._update_progress(progress, result, 0, "failed", progress_callback)

        return result

    def _optimize_all_routes(
        self,
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        schedule: dict[str, dict[int, list[str]]],
    ) -> dict[str, dict[int, dict]]:
        """Optimize routes for all staff and all days.

        Args:
            retailers: List of retailers
            staff: List of staff
            schedule: Schedule dictionary

        Returns:
            Dictionary of optimized routes
        """
        optimized_routes = {}
        retailers_by_id = {r.retailer_id: r for r in retailers}
        staff_by_id = {s.staff_id: s for s in staff}

        for staff_id, staff_schedule in schedule.items():
            staff_member = staff_by_id.get(staff_id)
            if not staff_member:
                continue

            optimized_routes[staff_id] = {}

            for day, retailer_ids in staff_schedule.items():
                if not retailer_ids:
                    continue

                # Get retailer locations
                retailer_locations = []
                for rid in retailer_ids:
                    r = retailers_by_id.get(rid)
                    if r:
                        retailer_locations.append((r.latitude, r.longitude))

                if not retailer_locations:
                    continue

                # Optimize route
                base_location = (
                    staff_member.base_latitude,
                    staff_member.base_longitude,
                )

                visit_order, cumulative_distances, total_distance = (
                    self.route_optimizer.optimize_daily_route_with_base(
                        base_location, retailer_locations
                    )
                )

                optimized_routes[staff_id][day] = {
                    "visit_order": visit_order,
                    "cumulative_distances": cumulative_distances,
                    "total_distance_km": total_distance,
                }

        return optimized_routes

    def _update_progress(
        self,
        progress: OptimizationProgress,
        result: OptimizationResult,
        percent: int,
        step: str,
        callback: Callable[[str, int, str], None] = None,
    ):
        """Update progress tracking."""
        progress.progress = percent
        progress.current_step = step
        result.current_step = step

        if callback:
            callback(progress.status, percent, step)

    def get_progress(self, run_id: str) -> Optional[OptimizationProgress]:
        """Get progress for a specific run."""
        return self.progress_store.get(run_id)

    def get_result(self, run_id: str) -> Optional[OptimizationResult]:
        """Get result for a specific run."""
        return self.results_store.get(run_id)

    def export_results(
        self, run_id: str, output_dir: Path, format: str = "excel"
    ) -> Optional[Path]:
        """Export optimization results.

        Args:
            run_id: Optimization run ID
            output_dir: Output directory
            format: Export format (excel, json)

        Returns:
            Path to exported file or None
        """
        result = self.results_store.get(run_id)
        if not result:
            logger.error(f"Run {run_id} not found")
            return None

        if result.status != "completed":
            logger.error(f"Run {run_id} is not completed")
            return None

        output_dir = Path(output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)

        if format == "excel":
            output_path = output_dir / f"tour_plan_{run_id}_{result.year}_{result.month:02d}.xlsx"
            return self.exporter.export_to_excel(
                schedule=result.schedule,
                optimized_routes=result.optimized_routes,
                retailers=result.retailers,
                staff=result.staff,
                month=result.month,
                year=result.year,
                output_path=output_path,
            )

        return None

    def cleanup_old_results(self, max_age_hours: int = 24):
        """Clean up results older than specified hours."""
        from datetime import timedelta

        now = datetime.now()
        to_remove = []

        for run_id, result in self.results_store.items():
            if result.completed_at and (now - result.completed_at) > timedelta(hours=max_age_hours):
                to_remove.append(run_id)

        for run_id in to_remove:
            del self.results_store[run_id]
            if run_id in self.progress_store:
                del self.progress_store[run_id]

        if to_remove:
            logger.info(f"Cleaned up {len(to_remove)} old results")


# Global pipeline instance
pipeline = OptimizationPipeline()

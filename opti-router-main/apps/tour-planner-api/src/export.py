"""Export tour plans to Excel and CSV formats."""

import io
import logging
import zipfile
from datetime import date
from pathlib import Path

import pandas as pd

import config
from src.models import RetailerBase, StaffBase

logger = logging.getLogger(__name__)


class TourPlanExporter:
    """Export tour plans to various formats."""

    def __init__(self):
        """Initialize exporter."""
        pass

    def export_to_excel(
        self,
        schedule: dict[str, dict[int, list[str]]],
        optimized_routes: dict[str, dict[int, dict]],  # staff_id -> day -> route_info
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        month: int,
        year: int,
        output_path: Path,
    ) -> Path:
        """Export tour plan to Excel with multiple sheets.

        Args:
            schedule: {staff_id: {day: [retailer_ids]}}
            optimized_routes: Route optimization results
            retailers: List of retailers
            staff: List of staff
            month: Month number
            year: Year
            output_path: Output file path

        Returns:
            Path to exported file
        """
        retailers_by_id = {r.retailer_id: r for r in retailers}
        staff_by_id = {s.staff_id: s for s in staff}

        # Create output directory
        output_path.parent.mkdir(parents=True, exist_ok=True)

        with pd.ExcelWriter(output_path, engine="openpyxl") as writer:
            # Sheet 1: Summary
            summary_df = self._create_summary_sheet(
                schedule, optimized_routes, retailers_by_id, staff_by_id
            )
            summary_df.to_excel(writer, sheet_name="Summary", index=False)

            # Sheet 2: Tour Plan
            tour_plan_df = self._create_tour_plan_sheet(
                schedule, optimized_routes, retailers_by_id, staff_by_id, month, year
            )
            tour_plan_df.to_excel(writer, sheet_name="Tour Plan", index=False)

            # Sheet 3: Unserved (if any)
            unserved_df = self._create_unserved_sheet(schedule, retailers, assignments={})
            if not unserved_df.empty:
                unserved_df.to_excel(writer, sheet_name="Unserved", index=False)

        logger.info(f"Exported tour plan to {output_path}")
        return output_path

    def _create_summary_sheet(
        self,
        schedule: dict[str, dict[int, list[str]]],
        optimized_routes: dict[str, dict[int, dict]],
        retailers_by_id: dict[str, RetailerBase],
        staff_by_id: dict[str, StaffBase],
    ) -> pd.DataFrame:
        """Create summary sheet DataFrame."""
        rows = []

        for staff_id, staff_schedule in schedule.items():
            staff = staff_by_id.get(staff_id)
            if not staff:
                continue

            # Count retailers and visits
            retailer_ids = set()
            total_visits = 0
            daily_distances = []

            for day, day_retailers in staff_schedule.items():
                for rid in day_retailers:
                    retailer_ids.add(rid)
                total_visits += len(day_retailers)

                # Get distance for this day
                if staff_id in optimized_routes and day in optimized_routes[staff_id]:
                    route_info = optimized_routes[staff_id][day]
                    daily_distances.append(route_info.get("total_distance_km", 0))

            # Calculate statistics
            avg_daily_distance = (
                sum(daily_distances) / len(daily_distances) if daily_distances else 0
            )
            max_daily_distance = max(daily_distances) if daily_distances else 0

            rows.append(
                {
                    "staff_id": staff_id,
                    "staff_name": staff.name,
                    "total_retailers": len(retailer_ids),
                    "total_visits": total_visits,
                    "avg_daily_distance_km": round(
                        avg_daily_distance, config.EXPORT_DECIMAL_PLACES
                    ),
                    "max_daily_distance_km": round(
                        max_daily_distance, config.EXPORT_DECIMAL_PLACES
                    ),
                    "unserved_count": 0,  # TODO: Track unserved
                }
            )

        return pd.DataFrame(rows)

    def _create_tour_plan_sheet(
        self,
        schedule: dict[str, dict[int, list[str]]],
        optimized_routes: dict[str, dict[int, dict]],
        retailers_by_id: dict[str, RetailerBase],
        staff_by_id: dict[str, StaffBase],
        month: int,
        year: int,
    ) -> pd.DataFrame:
        """Create detailed tour plan sheet DataFrame."""
        rows = []

        for staff_id, staff_schedule in schedule.items():
            staff = staff_by_id.get(staff_id)
            if not staff:
                continue

            for day, retailer_ids in staff_schedule.items():
                if not retailer_ids:
                    continue

                # Calculate date
                try:
                    visit_date = date(year, month, min(day, 28))  # Simple date calculation
                    date_str = visit_date.strftime(config.EXPORT_DATE_FORMAT)
                except Exception:
                    date_str = f"{year}-{month:02d}-{day:02d}"

                # Get route info
                route_info = optimized_routes.get(staff_id, {}).get(day, {})
                visit_order = route_info.get("visit_order", list(range(len(retailer_ids))))
                cumulative_distances = route_info.get(
                    "cumulative_distances", [0] * len(retailer_ids)
                )
                total_distance = route_info.get("total_distance_km", 0)

                # Create row for each visit
                for i, order_idx in enumerate(visit_order):
                    if order_idx >= len(retailer_ids):
                        continue

                    retailer_id = retailer_ids[order_idx]
                    retailer = retailers_by_id.get(retailer_id)
                    if not retailer:
                        continue

                    prev_distance = cumulative_distances[i] if i < len(cumulative_distances) else 0

                    rows.append(
                        {
                            "staff_id": staff_id,
                            "staff_name": staff.name,
                            "day_number": day,
                            "date": date_str,
                            "visit_order": i + 1,
                            "retailer_id": retailer_id,
                            "retailer_name": retailer.name,
                            "retailer_class": retailer.retailer_class,
                            "latitude": retailer.latitude,
                            "longitude": retailer.longitude,
                            "distance_from_previous_km": round(
                                prev_distance, config.EXPORT_DECIMAL_PLACES
                            ),
                            "cumulative_distance_km": round(
                                prev_distance, config.EXPORT_DECIMAL_PLACES
                            ),
                            "day_total_distance_km": round(
                                total_distance, config.EXPORT_DECIMAL_PLACES
                            ),
                        }
                    )

        return pd.DataFrame(rows)

    def _create_unserved_sheet(
        self,
        schedule: dict[str, dict[int, list[str]]],
        retailers: list[RetailerBase],
        assignments: dict[str, str],
    ) -> pd.DataFrame:
        """Create unserved retailers sheet."""
        # Find retailers not in schedule
        scheduled_ids = set()
        for staff_schedule in schedule.values():
            for day_retailers in staff_schedule.values():
                scheduled_ids.update(day_retailers)

        unserved = []
        for retailer in retailers:
            if retailer.retailer_id not in scheduled_ids:
                unserved.append(
                    {
                        "retailer_id": retailer.retailer_id,
                        "name": retailer.name,
                        "class": retailer.retailer_class,
                        "city": retailer.city,
                        "state": retailer.state,
                        "latitude": retailer.latitude,
                        "longitude": retailer.longitude,
                        "assigned_staff": assignments.get(retailer.retailer_id, ""),
                        "reason": "Not scheduled",
                    }
                )

        return pd.DataFrame(unserved)

    def export_staff_csv(
        self,
        staff_id: str,
        schedule: dict[str, dict[int, list[str]]],
        optimized_routes: dict[str, dict[int, dict]],
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        month: int,
        year: int,
        output_path: Path,
    ) -> Path:
        """Export single staff tour plan to CSV.

        Args:
            staff_id: Staff member ID
            schedule: Full schedule
            optimized_routes: Route optimization results
            retailers: List of retailers
            staff: List of staff
            month: Month number
            year: Year
            output_path: Output file path

        Returns:
            Path to exported file
        """
        staff_member = next((s for s in staff if s.staff_id == staff_id), None)
        if not staff_member:
            raise ValueError(f"Staff {staff_id} not found")

        retailers_by_id = {r.retailer_id: r for r in retailers}

        # Get staff schedule
        staff_schedule = schedule.get(staff_id, {})

        # Create rows
        rows = []
        for day, retailer_ids in staff_schedule.items():
            if not retailer_ids:
                continue

            # Get route info
            route_info = optimized_routes.get(staff_id, {}).get(day, {})
            visit_order = route_info.get("visit_order", list(range(len(retailer_ids))))

            for i, order_idx in enumerate(visit_order):
                if order_idx >= len(retailer_ids):
                    continue

                retailer_id = retailer_ids[order_idx]
                retailer = retailers_by_id.get(retailer_id)
                if not retailer:
                    continue

                rows.append(
                    {
                        "day_number": day,
                        "visit_order": i + 1,
                        "retailer_id": retailer_id,
                        "retailer_name": retailer.name,
                        "retailer_class": retailer.retailer_class,
                        "city": retailer.city,
                        "latitude": retailer.latitude,
                        "longitude": retailer.longitude,
                    }
                )

        # Export to CSV
        df = pd.DataFrame(rows)
        df.to_csv(output_path, index=False, encoding=config.CSV_ENCODING)

        logger.info(f"Exported staff {staff_id} tour plan to {output_path}")
        return output_path

    def export_all_staff_zip(
        self,
        schedule: dict[str, dict[int, list[str]]],
        optimized_routes: dict[str, dict[int, dict]],
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        month: int,
        year: int,
    ) -> bytes:
        """Export all staff tour plans as a ZIP file.

        Returns:
            ZIP file bytes
        """
        zip_buffer = io.BytesIO()

        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
            for staff_member in staff:
                staff_id = staff_member.staff_id

                # Create CSV in memory
                csv_buffer = io.StringIO()

                # Get data
                retailers_by_id = {r.retailer_id: r for r in retailers}
                staff_schedule = schedule.get(staff_id, {})

                rows = []
                for day, retailer_ids in staff_schedule.items():
                    if not retailer_ids:
                        continue

                    route_info = optimized_routes.get(staff_id, {}).get(day, {})
                    visit_order = route_info.get("visit_order", list(range(len(retailer_ids))))

                    for i, order_idx in enumerate(visit_order):
                        if order_idx >= len(retailer_ids):
                            continue

                        retailer_id = retailer_ids[order_idx]
                        retailer = retailers_by_id.get(retailer_id)
                        if not retailer:
                            continue

                        rows.append(
                            {
                                "day_number": day,
                                "visit_order": i + 1,
                                "retailer_id": retailer_id,
                                "retailer_name": retailer.name,
                                "retailer_class": retailer.retailer_class,
                                "city": retailer.city,
                                "latitude": retailer.latitude,
                                "longitude": retailer.longitude,
                            }
                        )

                if rows:
                    df = pd.DataFrame(rows)
                    df.to_csv(csv_buffer, index=False, encoding=config.CSV_ENCODING)

                    # Add to zip
                    filename = f"tour_plan_{staff_id}_{year}_{month:02d}.csv"
                    zip_file.writestr(filename, csv_buffer.getvalue())

        zip_buffer.seek(0)
        return zip_buffer.getvalue()

    def export_to_json(
        self,
        schedule: dict[str, dict[int, list[str]]],
        optimized_routes: dict[str, dict[int, dict]],
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        month: int,
        year: int,
    ) -> dict:
        """Export tour plan to JSON format for API responses.

        Returns:
            Dictionary representation of tour plan
        """
        retailers_by_id = {r.retailer_id: r for r in retailers}

        result = {
            "month": month,
            "year": year,
            "total_staff": len(staff),
            "staff_plans": [],
        }

        for staff_member in staff:
            staff_id = staff_member.staff_id
            staff_schedule = schedule.get(staff_id, {})

            staff_plan = {
                "staff_id": staff_id,
                "staff_name": staff_member.name,
                "days": [],
            }

            for day, retailer_ids in staff_schedule.items():
                if not retailer_ids:
                    continue

                route_info = optimized_routes.get(staff_id, {}).get(day, {})
                visit_order = route_info.get("visit_order", list(range(len(retailer_ids))))

                day_plan = {"day_number": day, "retailers": []}

                for i, order_idx in enumerate(visit_order):
                    if order_idx >= len(retailer_ids):
                        continue

                    retailer_id = retailer_ids[order_idx]
                    retailer = retailers_by_id.get(retailer_id)
                    if not retailer:
                        continue

                    day_plan["retailers"].append(
                        {
                            "retailer_id": retailer_id,
                            "name": retailer.name,
                            "class": retailer.retailer_class,
                            "latitude": retailer.latitude,
                            "longitude": retailer.longitude,
                            "visit_order": i + 1,
                        }
                    )

                if day_plan["retailers"]:
                    staff_plan["days"].append(day_plan)

            result["staff_plans"].append(staff_plan)

        return result

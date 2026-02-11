"""Business rule constraints and validations."""

import logging

import config
from src.models import RetailerBase, StaffBase

logger = logging.getLogger(__name__)


class ConstraintValidator:
    """Validate tour plans against business rules."""

    def __init__(self):
        """Initialize validator."""
        self.violations: list[dict] = []
        self.warnings: list[dict] = []

    def validate_schedule(
        self,
        schedule: dict[str, dict[int, list[str]]],
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        assignments: dict[str, str],
    ) -> tuple[bool, list[dict], list[dict]]:
        """Validate a complete schedule against all business rules.

        Args:
            schedule: {staff_id: {day: [retailer_ids]}}
            retailers: List of retailer objects
            staff: List of staff objects
            assignments: {retailer_id: staff_id}

        Returns:
            Tuple of (is_valid, violations, warnings)
        """
        self.violations = []
        self.warnings = []

        retailers_by_id = {r.retailer_id: r for r in retailers}
        staff_by_id = {s.staff_id: s for s in staff}

        # Validate daily constraints
        self._validate_daily_constraints(schedule, retailers_by_id, staff_by_id)

        # Validate visit frequency
        self._validate_visit_frequency(schedule, retailers_by_id)

        # validate territory assignments
        self._validate_territory_assignments(schedule, assignments)

        # Validate workload balance
        self._validate_workload_balance(schedule, staff)

        is_valid = len(self.violations) == 0

        logger.info(
            f"Validation complete: {len(self.violations)} violations, {len(self.warnings)} warnings"
        )

        return is_valid, self.violations, self.warnings

    def _validate_daily_constraints(
        self,
        schedule: dict[str, dict[int, list[str]]],
        retailers_by_id: dict[str, RetailerBase],
        staff_by_id: dict[str, StaffBase],
    ):
        """Validate daily visit limits and distance constraints."""
        for staff_id, staff_schedule in schedule.items():
            staff = staff_by_id.get(staff_id)
            if not staff:
                continue

            for day, retailer_ids in staff_schedule.items():
                # Check max visits per day
                if len(retailer_ids) > config.MAX_VISITS_PER_DAY:
                    self.violations.append(
                        {
                            "type": "MAX_VISITS_EXCEEDED",
                            "staff_id": staff_id,
                            "day": day,
                            "message": f"Day {day} has {len(retailer_ids)} visits, exceeding limit of {config.MAX_VISITS_PER_DAY}",
                            "severity": "error",
                        }
                    )

                # Check min visits per day (warn if too few)
                if 0 < len(retailer_ids) < config.MIN_VISITS_PER_DAY:
                    self.warnings.append(
                        {
                            "type": "MIN_VISITS_NOT_MET",
                            "staff_id": staff_id,
                            "day": day,
                            "message": f"Day {day} has only {len(retailer_ids)} visit(s), below minimum of {config.MIN_VISITS_PER_DAY}",
                            "severity": "warning",
                        }
                    )

    def _validate_visit_frequency(
        self,
        schedule: dict[str, dict[int, list[str]]],
        retailers_by_id: dict[str, RetailerBase],
    ):
        """Validate that visit frequency requirements are met."""
        # Count visits per retailer
        retailer_visit_days: dict[str, list[int]] = {}

        for staff_id, staff_schedule in schedule.items():
            for day, retailer_ids in staff_schedule.items():
                for retailer_id in retailer_ids:
                    if retailer_id not in retailer_visit_days:
                        retailer_visit_days[retailer_id] = []
                    retailer_visit_days[retailer_id].append(day)

        # Check each retailer
        for retailer_id, visit_days in retailer_visit_days.items():
            retailer = retailers_by_id.get(retailer_id)
            if not retailer:
                continue

            required_visits = config.VISIT_FREQUENCY.get(retailer.retailer_class, 0)
            actual_visits = len(visit_days)

            # For C-class, check if they have 0 or 1 visits (every 2 months)
            if retailer.retailer_class == "C":
                if actual_visits > 1:
                    self.violations.append(
                        {
                            "type": "TOO_MANY_VISITS",
                            "retailer_id": retailer_id,
                            "retailer_class": "C",
                            "message": f"C-class retailer has {actual_visits} visits, should have 0 or 1",
                            "severity": "error",
                        }
                    )
            else:
                # A and B class must have exact number of visits
                if actual_visits != required_visits:
                    self.violations.append(
                        {
                            "type": "INCORRECT_VISIT_COUNT",
                            "retailer_id": retailer_id,
                            "retailer_class": retailer.retailer_class,
                            "expected": required_visits,
                            "actual": actual_visits,
                            "message": f"Retailer should have {required_visits} visits, has {actual_visits}",
                            "severity": "error",
                        }
                    )

            # For A-class, check spacing between visits
            if retailer.retailer_class == "A" and len(visit_days) == 2:
                gap = abs(visit_days[1] - visit_days[0])
                if gap < config.A_CLASS_MIN_GAP_DAYS:
                    self.violations.append(
                        {
                            "type": "VISITS_TOO_CLOSE",
                            "retailer_id": retailer_id,
                            "retailer_class": "A",
                            "gap_days": gap,
                            "message": f"A-class visits are {gap} days apart, minimum is {config.A_CLASS_MIN_GAP_DAYS}",
                            "severity": "error",
                        }
                    )

    def _validate_territory_assignments(
        self, schedule: dict[str, dict[int, list[str]]], assignments: dict[str, str]
    ):
        """Validate that retailers are only visited by their assigned staff."""
        for staff_id, staff_schedule in schedule.items():
            for day, retailer_ids in staff_schedule.items():
                for retailer_id in retailer_ids:
                    assigned_staff = assignments.get(retailer_id)
                    if assigned_staff and assigned_staff != staff_id:
                        self.violations.append(
                            {
                                "type": "WRONG_STAFF_VISIT",
                                "retailer_id": retailer_id,
                                "assigned_staff": assigned_staff,
                                "visiting_staff": staff_id,
                                "message": f"Retailer assigned to {assigned_staff} but visited by {staff_id}",
                                "severity": "error",
                            }
                        )

    def _validate_workload_balance(
        self, schedule: dict[str, dict[int, list[str]]], staff: list[StaffBase]
    ):
        """Validate workload distribution is balanced."""
        staff_visits: dict[str, int] = {}

        for staff_id, staff_schedule in schedule.items():
            total_visits = sum(len(day_visits) for day_visits in staff_schedule.values())
            staff_visits[staff_id] = total_visits

        if not staff_visits:
            return

        avg_visits = sum(staff_visits.values()) / len(staff_visits)

        for staff_id, visits in staff_visits.items():
            if avg_visits > 0:
                deviation = abs((visits - avg_visits) / avg_visits * 100)
                if deviation > config.MAX_WORKLOAD_IMBALANCE_PERCENT:
                    self.warnings.append(
                        {
                            "type": "WORKLOAD_IMBALANCE",
                            "staff_id": staff_id,
                            "visits": visits,
                            "average": round(avg_visits, 1),
                            "deviation_percent": round(deviation, 1),
                            "message": f"Staff {staff_id} has {visits} visits vs average {avg_visits:.1f}",
                            "severity": "warning",
                        }
                    )

    def validate_retailer_data(self, retailers: list[RetailerBase]) -> tuple[bool, list[str]]:
        """Validate retailer data quality.

        Args:
            retailers: List of retailers

        Returns:
            Tuple of (is_valid, error_messages)
        """
        errors = []

        # Check for duplicate IDs
        ids = [r.retailer_id for r in retailers]
        duplicates = set([x for x in ids if ids.count(x) > 1])
        if duplicates:
            errors.append(f"Duplicate retailer IDs found: {duplicates}")

        # Check coordinates
        for r in retailers:
            if not (-90 <= r.latitude <= 90):
                errors.append(f"Retailer {r.retailer_id}: Invalid latitude {r.latitude}")
            if not (-180 <= r.longitude <= 180):
                errors.append(f"Retailer {r.retailer_id}: Invalid longitude {r.longitude}")

        # Check class distribution
        class_counts = {"A": 0, "B": 0, "C": 0}
        for r in retailers:
            if r.retailer_class in class_counts:
                class_counts[r.retailer_class] += 1

        total = len(retailers)
        if total > 0:
            for cls, count in class_counts.items():
                pct = count / total * 100
                logger.info(f"Class {cls}: {count} retailers ({pct:.1f}%)")

        return len(errors) == 0, errors

    def validate_staff_data(self, staff: list[StaffBase]) -> tuple[bool, list[str]]:
        """Validate staff data quality.

        Args:
            staff: List of staff members

        Returns:
            Tuple of (is_valid, error_messages)
        """
        errors = []

        # Check for duplicate IDs
        ids = [s.staff_id for s in staff]
        duplicates = set([x for x in ids if ids.count(x) > 1])
        if duplicates:
            errors.append(f"Duplicate staff IDs found: {duplicates}")

        # Check base coordinates
        for s in staff:
            if not (-90 <= s.base_latitude <= 90):
                errors.append(f"Staff {s.staff_id}: Invalid base_latitude {s.base_latitude}")
            if not (-180 <= s.base_longitude <= 180):
                errors.append(f"Staff {s.staff_id}: Invalid base_longitude {s.base_longitude}")

        return len(errors) == 0, errors

    def get_validation_summary(self) -> dict:
        """Get summary of validation results."""
        return {
            "total_violations": len(self.violations),
            "total_warnings": len(self.warnings),
            "error_violations": len([v for v in self.violations if v.get("severity") == "error"]),
            "warning_violations": len(
                [v for v in self.violations if v.get("severity") == "warning"]
            ),
        }

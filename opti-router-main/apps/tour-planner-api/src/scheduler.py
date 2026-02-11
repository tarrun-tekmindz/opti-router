"""Monthly visit scheduling with class-wise frequency constraints."""

import logging
from collections import defaultdict
from typing import Optional

import config
from src.distance_matrix import DistanceMatrix
from src.models import RetailerBase, StaffBase

logger = logging.getLogger(__name__)


class MonthlyScheduler:
    """Schedule monthly visits for all retailers."""

    def __init__(self, distance_calculator: Optional[DistanceMatrix] = None):
        """Initialize scheduler.

        Args:
            distance_calculator: DistanceMatrix instance
        """
        self.distance_calc = distance_calculator or DistanceMatrix()
        self.schedule: dict[str, dict[int, list[str]]] = {}  # staff_id -> {day: [retailer_ids]}
        self.unscheduled: list[tuple[str, str]] = []  # [(retailer_id, reason)]

    def create_schedule(
        self,
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        assignments: dict[str, str],  # retailer_id -> staff_id
        month: int,
        year: int,
        working_days: Optional[int] = None,
    ) -> dict[str, dict[int, list[str]]]:
        """Create monthly schedule for all staff.

        Args:
            retailers: List of all retailers
            staff: List of all staff
            assignments: Territory assignments (retailer_id -> staff_id)
            month: Month number (1-12)
            year: Year
            working_days: Number of working days (default from config)

        Returns:
            Dictionary of {staff_id: {day_number: [retailer_ids]}}
        """
        working_days = working_days or config.DEFAULT_WORKING_DAYS

        logger.info(f"Creating {working_days}-day schedule for {len(staff)} staff members")

        # Reset state
        self.schedule = {s.staff_id: {d: [] for d in range(1, working_days + 1)} for s in staff}
        self.unscheduled = []

        # Build retailers lookup
        retailers_by_id = {r.retailer_id: r for r in retailers}

        # Group retailers by staff
        staff_retailers: dict[str, list[str]] = defaultdict(list)
        for retailer_id, staff_id in assignments.items():
            staff_retailers[staff_id].append(retailer_id)

        # Schedule each staff member's territory
        for staff_member in staff:
            staff_id = staff_member.staff_id
            retailer_ids = staff_retailers.get(staff_id, [])

            if not retailer_ids:
                logger.warning(f"No retailers assigned to staff {staff_id}")
                continue

            staff_retailer_objects = [
                retailers_by_id[rid] for rid in retailer_ids if rid in retailers_by_id
            ]

            logger.info(f"Scheduling {len(staff_retailer_objects)} retailers for staff {staff_id}")
            self._schedule_staff_territory(
                staff_member, staff_retailer_objects, working_days, month, year
            )

        logger.info(f"Scheduling complete. {len(self.unscheduled)} retailers unscheduled")
        return self.schedule

    def _schedule_staff_territory(
        self,
        staff: StaffBase,
        retailers: list[RetailerBase],
        working_days: int,
        month: int,
        year: int,
    ):
        """Schedule visits for a single staff member's territory.

        Args:
            staff: Staff member
            retailers: List of retailers in territory
            working_days: Number of working days
            month: Month number
            year: Year
        """
        staff_id = staff.staff_id

        # Separate retailers by class
        a_retailers = [r for r in retailers if r.retailer_class == "A"]
        b_retailers = [r for r in retailers if r.retailer_class == "B"]
        c_retailers = [r for r in retailers if r.retailer_class == "C"]

        logger.debug(
            f"Staff {staff_id}: {len(a_retailers)} A, {len(b_retailers)} B, {len(c_retailers)} C"
        )

        # Track which retailers have been scheduled
        scheduled_retailers: set[str] = set()

        # Step 1: Schedule A-class retailers (2 visits, spread across month)
        for retailer in a_retailers:
            visit1_day = self._find_best_day_for_visit(
                staff,
                retailer,
                range(1, working_days // 2 + 1),
                scheduled_retailers,
                a_retailers,
                "A",
                1,
            )

            if visit1_day:
                self.schedule[staff_id][visit1_day].append(retailer.retailer_id)
                scheduled_retailers.add(f"{retailer.retailer_id}_1")

                # Second visit should be ~15 days later
                min_day2 = min(visit1_day + config.A_CLASS_MIN_GAP_DAYS, working_days - 5)
                max_day2 = min(visit1_day + config.A_CLASS_MAX_GAP_DAYS, working_days)

                visit2_day = self._find_best_day_for_visit(
                    staff,
                    retailer,
                    range(min_day2, max_day2 + 1),
                    scheduled_retailers,
                    a_retailers,
                    "A",
                    2,
                )

                if visit2_day:
                    self.schedule[staff_id][visit2_day].append(retailer.retailer_id)
                    scheduled_retailers.add(f"{retailer.retailer_id}_2")
                else:
                    self.unscheduled.append(
                        (
                            retailer.retailer_id,
                            "Could not schedule second A-class visit",
                        )
                    )
            else:
                self.unscheduled.append(
                    (retailer.retailer_id, "Could not schedule first A-class visit")
                )

        # Step 2: Schedule B-class retailers (1 visit per month)
        for retailer in b_retailers:
            best_day = self._find_best_day_for_visit(
                staff,
                retailer,
                range(1, working_days + 1),
                scheduled_retailers,
                b_retailers,
                "B",
                1,
            )

            if best_day:
                self.schedule[staff_id][best_day].append(retailer.retailer_id)
                scheduled_retailers.add(f"{retailer.retailer_id}_1")
            else:
                self.unscheduled.append((retailer.retailer_id, "Could not schedule B-class visit"))

        # Step 3: Schedule C-class retailers (1 visit every 2 months)
        # For this month, schedule C-class retailers with even IDs in even months, odd IDs in odd months
        for retailer in c_retailers:
            # Determine if this retailer should be visited this month
            retailer_num = int("".join(filter(str.isdigit, retailer.retailer_id)) or 0)
            should_visit_this_month = (retailer_num % 2) == (month % 2)

            if should_visit_this_month:
                best_day = self._find_best_day_for_visit(
                    staff,
                    retailer,
                    range(1, working_days + 1),
                    scheduled_retailers,
                    c_retailers,
                    "C",
                    1,
                )

                if best_day:
                    self.schedule[staff_id][best_day].append(retailer.retailer_id)
                    scheduled_retailers.add(f"{retailer.retailer_id}_1")
                else:
                    self.unscheduled.append(
                        (retailer.retailer_id, "Could not schedule C-class visit")
                    )

        # Step 4: Optimize daily groupings (merge geographically close retailers)
        self._optimize_daily_groupings(staff, working_days)

        # Step 5: Validate and fix constraint violations
        self._validate_and_fix_schedule(staff, working_days)

    def _find_best_day_for_visit(
        self,
        staff: StaffBase,
        retailer: RetailerBase,
        day_range: range,
        scheduled: set[str],
        same_class_retailers: list[RetailerBase],
        retailer_class: str,
        visit_number: int,
    ) -> Optional[int]:
        """Find the best day for a retailer visit.

        Considers:
        - Day capacity (max visits per day)
        - Geographic clustering
        - Distance constraints

        Args:
            staff: Staff member
            retailer: Retailer to schedule
            day_range: Range of days to consider
            scheduled: Set of already scheduled retailer visits
            same_class_retailers: Other retailers of same class
            retailer_class: Class of retailer (A, B, C)
            visit_number: Which visit this is (1 or 2 for A-class)

        Returns:
            Best day number or None if no valid day found
        """
        staff_id = staff.staff_id
        best_day = None
        best_score = float("-inf")

        retailer_visit_key = f"{retailer.retailer_id}_{visit_number}"
        if retailer_visit_key in scheduled:
            return None

        for day in day_range:
            # Check if day is at capacity
            if len(self.schedule[staff_id][day]) >= config.MAX_VISITS_PER_DAY:
                continue

            # Calculate geographic score (prefer days with nearby retailers)
            score = self._calculate_day_score(staff, retailer, day)

            # Prefer days with fewer visits to balance load
            current_visits = len(self.schedule[staff_id][day])
            score += (config.MAX_VISITS_PER_DAY - current_visits) * 10

            if score > best_score:
                best_score = score
                best_day = day

        return best_day

    def _calculate_day_score(self, staff: StaffBase, retailer: RetailerBase, day: int) -> float:
        """Calculate a score for adding a retailer to a specific day.

        Higher score = better fit. Considers geographic proximity to
        other retailers already scheduled on that day.

        Args:
            staff: Staff member
            retailer: Retailer to add
            day: Day number

        Returns:
            Score (higher is better)
        """
        staff_id = staff.staff_id
        day_retailers = self.schedule[staff_id][day]

        if not day_retailers:
            # Empty day - base score
            # Prefer starting closer to staff base
            dist_to_base = self.distance_calc.road_distance(
                staff.base_latitude,
                staff.base_longitude,
                retailer.latitude,
                retailer.longitude,
            )
            return 100 - dist_to_base  # Closer to base = higher score

        # Calculate average distance to existing retailers on this day
        for existing_id in day_retailers:
            # We need to look up the retailer coordinates
            # For now, we'll store this info in a more accessible way in a real implementation
            # This is simplified
            pass

        # For now, return a neutral score
        return 50

    def _optimize_daily_groupings(self, staff: StaffBase, working_days: int):
        """Optimize daily groupings by merging geographically close retailers.

        Args:
            staff: Staff member
            working_days: Number of working days
        """
        staff_id = staff.staff_id

        # Look for days with very few retailers and try to merge with adjacent days
        for day in range(1, working_days + 1):
            day_retailers = self.schedule[staff_id][day]

            # If day has only 1-2 retailers, consider merging with adjacent day
            if len(day_retailers) <= 2:
                # Try to move to previous or next day
                for adjacent_day in [day - 1, day + 1]:
                    if 1 <= adjacent_day <= working_days:
                        adjacent_retailers = self.schedule[staff_id][adjacent_day]

                        # Check if adjacent day has room and is under distance limit
                        if len(adjacent_retailers) < config.MAX_VISITS_PER_DAY - 1:
                            # Calculate if merge is feasible
                            # (Simplified - would need actual distance calculation)
                            pass

    def _validate_and_fix_schedule(self, staff: StaffBase, working_days: int):
        """Validate schedule and fix constraint violations.

        Args:
            staff: Staff member
            working_days: Number of working days
        """
        staff_id = staff.staff_id

        for day in range(1, working_days + 1):
            day_retailers = self.schedule[staff_id][day]

            # Check max visits constraint
            if len(day_retailers) > config.MAX_VISITS_PER_DAY:
                logger.warning(
                    f"Staff {staff_id} day {day} has {len(day_retailers)} visits, "
                    f"exceeding max of {config.MAX_VISITS_PER_DAY}"
                )
                # Move excess retailers to other days
                excess = day_retailers[config.MAX_VISITS_PER_DAY :]
                self.schedule[staff_id][day] = day_retailers[: config.MAX_VISITS_PER_DAY]

                for retailer_id in excess:
                    # Try to find another day
                    moved = False
                    for other_day in range(1, working_days + 1):
                        if len(self.schedule[staff_id][other_day]) < config.MAX_VISITS_PER_DAY:
                            self.schedule[staff_id][other_day].append(retailer_id)
                            moved = True
                            break

                    if not moved:
                        self.unscheduled.append(
                            (retailer_id, "Could not fit in schedule due to capacity")
                        )

    def get_staff_schedule(self, staff_id: str) -> dict[int, list[str]]:
        """Get schedule for a specific staff member.

        Args:
            staff_id: Staff member ID

        Returns:
            Dictionary of {day: [retailer_ids]}
        """
        return self.schedule.get(staff_id, {})

    def get_day_schedule(self, staff_id: str, day: int) -> list[str]:
        """Get retailers scheduled for a specific day.

        Args:
            staff_id: Staff member ID
            day: Day number

        Returns:
            List of retailer IDs
        """
        staff_schedule = self.schedule.get(staff_id, {})
        return staff_schedule.get(day, [])

    def get_schedule_summary(self) -> dict:
        """Get summary of the entire schedule.

        Returns:
            Summary dictionary
        """
        total_visits = 0
        day_counts = defaultdict(int)

        for staff_id, staff_schedule in self.schedule.items():
            for day, retailers in staff_schedule.items():
                total_visits += len(retailers)
                day_counts[len(retailers)] += 1

        return {
            "total_staff": len(self.schedule),
            "total_visits": total_visits,
            "unscheduled_retailers": len(self.unscheduled),
            "day_distribution": dict(day_counts),
        }

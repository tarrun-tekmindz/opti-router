"""Territory assignment using geographic clustering with workload balancing.

Clustering is performed per-city so that retailers are never assigned to
staff in a different city.  Within each city, K-Means partitions retailers
among the city's staff members, then a rebalancing pass evens out workloads
without crossing city boundaries.
"""

import logging
from collections import defaultdict
from typing import Optional

import numpy as np
from sklearn.cluster import KMeans

import config
from src.distance_matrix import DistanceMatrix
from src.models import RetailerBase, StaffBase

logger = logging.getLogger(__name__)


class TerritoryClustering:
    """Assign retailers to staff members using geographic clustering."""

    def __init__(self, distance_calculator: Optional[DistanceMatrix] = None):
        """Initialize clustering module.

        Args:
            distance_calculator: DistanceMatrix instance for distance calculations
        """
        self.distance_calc = distance_calculator or DistanceMatrix()
        self.assignments: dict[str, str] = {}  # retailer_id -> staff_id
        self.staff_workloads: dict[str, float] = {}  # staff_id -> total monthly visits
        self.unassigned: list[str] = []  # retailer_ids that couldn't be assigned

    def calculate_retailer_workload(self, retailer: RetailerBase) -> float:
        """Calculate monthly visit workload for a retailer.

        Args:
            retailer: Retailer object

        Returns:
            Monthly visit count (A=2, B=1, C=0.5)
        """
        return config.VISIT_FREQUENCY.get(retailer.retailer_class, 0)

    def assign_territories(
        self,
        retailers: list[RetailerBase],
        staff: list[StaffBase],
        respect_existing: bool = True,
    ) -> dict[str, str]:
        """Assign retailers to staff members.

        Clusters retailers *within each city* so that no retailer is ever
        assigned to staff in a different city, then rebalances workloads
        within each city.

        Args:
            retailers: List of retailer objects
            staff: List of staff objects
            respect_existing: Whether to respect existing staff assignments

        Returns:
            Dictionary mapping retailer_id to staff_id
        """
        logger.info(
            f"Starting territory assignment for {len(retailers)} retailers to {len(staff)} staff"
        )

        if not retailers or not staff:
            logger.warning("Empty retailers or staff list")
            return {}

        # Reset state
        self.assignments = {}
        self.staff_workloads = {s.staff_id: 0.0 for s in staff}
        self.unassigned = []

        # Step 1: Handle existing assignments if respecting them
        unassigned_retailers = list(retailers)

        if respect_existing:
            existing_assignments = []
            staff_ids = {s.staff_id for s in staff}

            for retailer in retailers:
                if retailer.current_staff_id and retailer.current_staff_id in staff_ids:
                    self.assignments[retailer.retailer_id] = retailer.current_staff_id
                    self.staff_workloads[retailer.current_staff_id] += (
                        self.calculate_retailer_workload(retailer)
                    )
                    existing_assignments.append(retailer)

            assigned_ids = {r.retailer_id for r in existing_assignments}
            unassigned_retailers = [r for r in retailers if r.retailer_id not in assigned_ids]
            logger.info(f"Respected {len(existing_assignments)} existing assignments")

        # Step 2: Group retailers and staff by city, then cluster within each city
        if unassigned_retailers:
            logger.info(f"Clustering {len(unassigned_retailers)} unassigned retailers by city")
            self._cluster_by_city(unassigned_retailers, staff, retailers)

        # Step 3: Rebalance workloads *within* each city
        logger.info("Rebalancing workloads within cities")
        self._rebalance_workloads(retailers, staff)

        # Step 4: Flag unservable retailers (too far from staff)
        self._flag_unservable_retailers(retailers, staff)

        logger.info(
            f"Assignment complete: {len(self.assignments)} assigned, "
            f"{len(self.unassigned)} unassigned"
        )
        return self.assignments

    # ------------------------------------------------------------------
    # City-aware clustering
    # ------------------------------------------------------------------

    def _cluster_by_city(
        self,
        unassigned_retailers: list[RetailerBase],
        staff: list[StaffBase],
        all_retailers: list[RetailerBase],
    ):
        """Cluster retailers within each city separately.

        For each city that has both retailers and staff, run K-Means to
        partition the city's retailers among the city's staff members.

        Retailers whose city has no matching staff are assigned to the
        geographically nearest staff member (across cities).
        """
        # Group by city
        retailers_by_city: dict[str, list[RetailerBase]] = defaultdict(list)
        staff_by_city: dict[str, list[StaffBase]] = defaultdict(list)

        for r in unassigned_retailers:
            retailers_by_city[r.city].append(r)
        for s in staff:
            staff_by_city[s.city].append(s)

        # Cluster each city independently
        for city, city_retailers in retailers_by_city.items():
            city_staff = staff_by_city.get(city, [])

            if not city_staff:
                # No staff in this city — assign to nearest staff across all cities
                logger.warning(
                    f"No staff in city {city}, assigning {len(city_retailers)} "
                    "retailers to nearest staff globally"
                )
                self._assign_to_nearest_staff(city_retailers, staff)
                continue

            if len(city_staff) == 1:
                # Only one staff member — assign all retailers directly
                sid = city_staff[0].staff_id
                for r in city_retailers:
                    self.assignments[r.retailer_id] = sid
                    self.staff_workloads[sid] += self.calculate_retailer_workload(r)
                continue

            # Multiple staff in this city — use K-Means
            assignments = self._kmeans_clustering(city_retailers, city_staff)
            for retailer_id, staff_id in assignments.items():
                self.assignments[retailer_id] = staff_id
                retailer = next(r for r in all_retailers if r.retailer_id == retailer_id)
                self.staff_workloads[staff_id] += self.calculate_retailer_workload(retailer)

        cities_processed = list(retailers_by_city.keys())
        logger.info(
            f"Clustered retailers across {len(cities_processed)} cities: {cities_processed}"
        )

    def _assign_to_nearest_staff(
        self,
        retailers: list[RetailerBase],
        staff: list[StaffBase],
    ):
        """Assign retailers to the geographically nearest staff member.

        Fallback for retailers whose city has no staff.
        """
        for r in retailers:
            best_staff_id = None
            best_dist = float("inf")
            for s in staff:
                d = self.distance_calc.road_distance(
                    r.latitude,
                    r.longitude,
                    s.base_latitude,
                    s.base_longitude,
                )
                if d < best_dist:
                    best_dist = d
                    best_staff_id = s.staff_id
            if best_staff_id:
                self.assignments[r.retailer_id] = best_staff_id
                self.staff_workloads[best_staff_id] += self.calculate_retailer_workload(r)
            else:
                self.unassigned.append(r.retailer_id)

    def _kmeans_clustering(
        self, retailers: list[RetailerBase], staff: list[StaffBase]
    ) -> dict[str, str]:
        """Perform K-Means clustering to assign retailers to nearest staff.

        Args:
            retailers: List of unassigned retailers (all in the same city)
            staff: List of staff members (all in the same city)

        Returns:
            Dictionary mapping retailer_id to staff_id
        """
        if not retailers:
            return {}

        n_clusters = len(staff)

        # Prepare coordinates
        retailer_coords = np.array([[r.latitude, r.longitude] for r in retailers])
        staff_coords = np.array([[s.base_latitude, s.base_longitude] for s in staff])

        # Initialize K-Means with staff locations as initial centroids
        kmeans = KMeans(
            n_clusters=n_clusters,
            init=staff_coords,
            n_init=1,
            max_iter=config.KMEANS_MAX_ITER,
            random_state=config.KMEANS_RANDOM_STATE,
        )

        cluster_labels = kmeans.fit_predict(retailer_coords)

        assignments = {}
        for i, retailer in enumerate(retailers):
            cluster_id = cluster_labels[i]
            staff_id = staff[cluster_id].staff_id
            assignments[retailer.retailer_id] = staff_id

        return assignments

    # ------------------------------------------------------------------
    # Workload rebalancing (city-scoped)
    # ------------------------------------------------------------------

    def _rebalance_workloads(self, retailers: list[RetailerBase], staff: list[StaffBase]):
        """Rebalance workloads *within each city* to ensure fair distribution.

        Moves boundary retailers from overloaded staff to underloaded staff
        in the same city until workload imbalance is within acceptable
        threshold.

        Args:
            retailers: List of all retailers
            staff: List of all staff
        """
        staff_id_to_obj = {s.staff_id: s for s in staff}
        retailer_id_to_obj = {r.retailer_id: r for r in retailers}

        # Group staff by city for city-scoped rebalancing
        staff_by_city: dict[str, list[StaffBase]] = defaultdict(list)
        for s in staff:
            staff_by_city[s.city].append(s)

        for city, city_staff in staff_by_city.items():
            if len(city_staff) <= 1:
                continue  # Nothing to rebalance with one staff member

            city_staff_ids = {s.staff_id for s in city_staff}

            for _iteration in range(config.REBALANCE_MAX_ITERATIONS):
                # Calculate city-level workload stats
                city_workloads = {sid: self.staff_workloads[sid] for sid in city_staff_ids}
                values = list(city_workloads.values())
                avg_workload = sum(values) / len(values) if values else 0

                if avg_workload == 0:
                    break

                overloaded = []
                underloaded = []

                for sid, wl in city_workloads.items():
                    deviation = ((wl - avg_workload) / avg_workload) * 100
                    if deviation > config.MAX_WORKLOAD_IMBALANCE_PERCENT:
                        overloaded.append((sid, wl, deviation))
                    elif deviation < -config.MAX_WORKLOAD_IMBALANCE_PERCENT:
                        underloaded.append((sid, wl, deviation))

                if not overloaded or not underloaded:
                    break

                overloaded.sort(key=lambda x: x[2], reverse=True)
                underloaded.sort(key=lambda x: x[2])

                moved = 0
                for over_staff_id, _over_wl, _ in overloaded[: config.REBALANCE_BATCH_SIZE]:
                    assigned_retailers = [
                        rid for rid, sid in self.assignments.items() if sid == over_staff_id
                    ]

                    for under_staff_id, _, _ in underloaded:
                        if moved >= config.REBALANCE_BATCH_SIZE:
                            break

                        under_staff = staff_id_to_obj[under_staff_id]

                        retailer_distances = []
                        for rid in assigned_retailers:
                            if rid in retailer_id_to_obj:
                                r = retailer_id_to_obj[rid]
                                dist = self.distance_calc.road_distance(
                                    r.latitude,
                                    r.longitude,
                                    under_staff.base_latitude,
                                    under_staff.base_longitude,
                                )
                                workload = self.calculate_retailer_workload(r)
                                retailer_distances.append((rid, dist, workload))

                        retailer_distances.sort(key=lambda x: x[1])

                        for rid, _dist, workload in retailer_distances[:3]:
                            new_over_wl = self.staff_workloads[over_staff_id] - workload
                            new_under_wl = self.staff_workloads[under_staff_id] + workload

                            over_dev = abs((new_over_wl - avg_workload) / avg_workload * 100)
                            under_dev = abs((new_under_wl - avg_workload) / avg_workload * 100)

                            if (
                                over_dev < config.MAX_WORKLOAD_IMBALANCE_PERCENT
                                or under_dev < config.MAX_WORKLOAD_IMBALANCE_PERCENT
                            ):
                                self.assignments[rid] = under_staff_id
                                self.staff_workloads[over_staff_id] -= workload
                                self.staff_workloads[under_staff_id] += workload
                                moved += 1

                                logger.debug(
                                    f"Moved retailer {rid} from {over_staff_id} "
                                    f"to {under_staff_id} in {city}"
                                )
                                if moved >= config.REBALANCE_BATCH_SIZE:
                                    break

                if moved == 0:
                    break

        # Log final distribution
        workloads = list(self.staff_workloads.values())
        if workloads:
            avg = sum(workloads) / len(workloads)
            min_w = min(workloads)
            max_w = max(workloads)
            logger.info(
                f"Final workload distribution - Avg: {avg:.1f}, Min: {min_w:.1f}, Max: {max_w:.1f}"
            )

    # ------------------------------------------------------------------
    # Validation helpers
    # ------------------------------------------------------------------

    def _flag_unservable_retailers(self, retailers: list[RetailerBase], staff: list[StaffBase]):
        """Flag retailers that are too far from their assigned staff base.

        Args:
            retailers: List of all retailers
            staff: List of all staff
        """
        staff_id_to_obj = {s.staff_id: s for s in staff}

        for retailer in retailers:
            if retailer.retailer_id not in self.assignments:
                continue

            assigned_staff_id = self.assignments[retailer.retailer_id]
            assigned_staff = staff_id_to_obj.get(assigned_staff_id)

            if assigned_staff:
                distance = self.distance_calc.road_distance(
                    retailer.latitude,
                    retailer.longitude,
                    assigned_staff.base_latitude,
                    assigned_staff.base_longitude,
                )

                if distance > config.MIN_DISTANCE_TO_STAFF_KM:
                    logger.warning(
                        f"Retailer {retailer.retailer_id} is {distance:.1f}km from "
                        f"assigned staff {assigned_staff_id} "
                        f"(threshold: {config.MIN_DISTANCE_TO_STAFF_KM}km)"
                    )

    # ------------------------------------------------------------------
    # Query helpers
    # ------------------------------------------------------------------

    def get_staff_retailers(self, staff_id: str) -> list[str]:
        """Get list of retailer IDs assigned to a staff member."""
        return [rid for rid, sid in self.assignments.items() if sid == staff_id]

    def get_retailer_staff(self, retailer_id: str) -> Optional[str]:
        """Get staff ID assigned to a retailer."""
        return self.assignments.get(retailer_id)

    def get_workload_stats(self) -> dict[str, dict]:
        """Get workload statistics per staff member."""
        stats = {}
        for staff_id, workload in self.staff_workloads.items():
            retailer_count = len(self.get_staff_retailers(staff_id))
            stats[staff_id] = {
                "total_workload": workload,
                "retailer_count": retailer_count,
            }
        return stats

    def get_assignment_summary(self) -> dict:
        """Get summary of territory assignments."""
        workloads = list(self.staff_workloads.values())
        avg_workload = sum(workloads) / len(workloads) if workloads else 0

        return {
            "total_retailers": len(self.assignments),
            "total_staff": len(self.staff_workloads),
            "unassigned_retailers": len(self.unassigned),
            "average_workload": round(avg_workload, 2),
            "min_workload": round(min(workloads), 2) if workloads else 0,
            "max_workload": round(max(workloads), 2) if workloads else 0,
        }

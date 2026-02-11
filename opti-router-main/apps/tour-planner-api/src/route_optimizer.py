"""Route optimization using TSP solver (OR-Tools with fallback to nearest-neighbor)."""

import logging

import config
from src.distance_matrix import DistanceMatrix

logger = logging.getLogger(__name__)

# Try to import OR-Tools, fall back to nearest-neighbor if not available
try:
    from ortools.constraint_solver import pywrapcp, routing_enums_pb2

    ORTOOLS_AVAILABLE = True
    logger.info("OR-Tools available for route optimization")
except ImportError:
    ORTOOLS_AVAILABLE = False
    logger.warning("OR-Tools not available, using nearest-neighbor fallback")


class RouteOptimizer:
    """Optimize daily routes using TSP solver."""

    def __init__(self, distance_calculator: DistanceMatrix = None):
        """Initialize route optimizer.

        Args:
            distance_calculator: DistanceMatrix instance
        """
        self.distance_calc = distance_calculator or DistanceMatrix()

    def optimize_route(
        self, locations: list[tuple[float, float]], start_end_index: int = 0
    ) -> tuple[list[int], float]:
        """Optimize route visiting all locations.

        Uses OR-Tools TSP solver if available, otherwise uses nearest-neighbor.

        Args:
            locations: List of (latitude, longitude) tuples
            start_end_index: Index of location that is both start and end

        Returns:
            Tuple of (ordered indices, total distance in km)
        """
        if len(locations) <= 1:
            return list(range(len(locations))), 0.0

        if (
            ORTOOLS_AVAILABLE and len(locations) <= 100
        ):  # OR-Tools works well for small-medium problems
            return self._solve_with_ortools(locations, start_end_index)
        else:
            return self._solve_with_nearest_neighbor(locations, start_end_index)

    def _solve_with_ortools(
        self, locations: list[tuple[float, float]], start_end_index: int = 0
    ) -> tuple[list[int], float]:
        """Solve TSP using Google OR-Tools.

        Args:
            locations: List of (latitude, longitude) tuples
            start_end_index: Index of start/end location

        Returns:
            Tuple of (ordered indices, total distance in km)
        """
        # Build distance matrix
        distance_matrix = self.distance_calc.get_distance_matrix(locations)

        # Convert to integer matrix (OR-Tools requires integers)
        # Scale by 100 to preserve 2 decimal places while keeping values manageable
        scale_factor = 100
        int_distance_matrix = (distance_matrix * scale_factor).astype(int)

        # Create routing model
        manager = pywrapcp.RoutingIndexManager(
            len(locations),
            1,  # Number of vehicles
            start_end_index,  # Start and end at same location
        )
        routing = pywrapcp.RoutingModel(manager)

        # Define distance callback
        def distance_callback(from_index, to_index):
            from_node = manager.IndexToNode(from_index)
            to_node = manager.IndexToNode(to_index)
            return int_distance_matrix[from_node][to_node]

        transit_callback_index = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

        # NOTE: We intentionally do NOT add a distance dimension with a hard
        # capacity constraint here.  The daily distance limit (50 km) is
        # enforced by the scheduler when it groups retailers into days.  The
        # TSP solver's only job is to find the shortest route through the
        # stops that have already been selected for a given day.  Adding a
        # hard capacity makes the problem infeasible when the round-trip
        # distance (base -> stops -> base) exceeds the budget even by a
        # tiny amount, causing OR-Tools to return no solution.

        # Search parameters
        search_parameters = pywrapcp.DefaultRoutingSearchParameters()
        search_parameters.first_solution_strategy = getattr(
            routing_enums_pb2.FirstSolutionStrategy,
            config.ORTOOLS_FIRST_SOLUTION_STRATEGY,
        )

        # For small routes, the first solution is good enough — skip the
        # expensive metaheuristic to keep the pipeline fast.
        n = len(locations)
        if n > getattr(config, "ORTOOLS_FAST_THRESHOLD", 8):
            search_parameters.local_search_metaheuristic = getattr(
                routing_enums_pb2.LocalSearchMetaheuristic,
                config.ORTOOLS_LOCAL_SEARCH_METAHEURISTIC,
            )
            search_parameters.time_limit.FromSeconds(config.ORTOOLS_TIME_LIMIT_SECONDS)
        else:
            # For small routes just accept the first (cheapest-arc) solution
            search_parameters.time_limit.FromMilliseconds(200)

        # Solve
        solution = routing.SolveWithParameters(search_parameters)

        if solution:
            # Extract route
            index = routing.Start(0)
            route = []
            total_distance = 0.0

            while not routing.IsEnd(index):
                node_index = manager.IndexToNode(index)
                route.append(node_index)
                previous_index = index
                index = solution.Value(routing.NextVar(index))
                total_distance += distance_callback(previous_index, index) / scale_factor

            # Add end node
            route.append(manager.IndexToNode(index))

            return route, total_distance
        else:
            logger.warning("OR-Tools could not find solution, falling back to nearest-neighbor")
            return self._solve_with_nearest_neighbor(locations, start_end_index)

    def _solve_with_nearest_neighbor(
        self, locations: list[tuple[float, float]], start_end_index: int = 0
    ) -> tuple[list[int], float]:
        """Solve TSP using nearest-neighbor heuristic.

        Simple but fast fallback when OR-Tools is not available.

        Args:
            locations: List of (latitude, longitude) tuples
            start_end_index: Index of start/end location

        Returns:
            Tuple of (ordered indices, total distance in km)
        """
        n = len(locations)
        if n == 0:
            return [], 0.0
        if n == 1:
            return [0], 0.0

        # Build distance matrix
        distance_matrix = self.distance_calc.get_distance_matrix(locations)

        # Nearest-neighbor algorithm
        unvisited = set(range(n))
        unvisited.remove(start_end_index)

        route = [start_end_index]
        current = start_end_index
        total_distance = 0.0

        while unvisited:
            # Find nearest unvisited
            nearest = None
            nearest_dist = float("inf")

            for node in unvisited:
                dist = distance_matrix[current][node]
                if dist < nearest_dist:
                    nearest_dist = dist
                    nearest = node

            # Move to nearest
            route.append(nearest)
            total_distance += nearest_dist
            unvisited.remove(nearest)
            current = nearest

        # Return to start
        total_distance += distance_matrix[current][start_end_index]
        route.append(start_end_index)

        return route, total_distance

    def optimize_daily_route_with_base(
        self,
        base_location: tuple[float, float],
        retailer_locations: list[tuple[float, float]],
    ) -> tuple[list[int], list[float], float]:
        """Optimize route starting and ending at base location.

        Args:
            base_location: (latitude, longitude) of staff base
            retailer_locations: List of retailer (latitude, longitude) tuples

        Returns:
            Tuple of (ordered retailer indices, cumulative distances, total distance)
        """
        if not retailer_locations:
            return [], [], 0.0

        # Combine base and retailer locations
        all_locations = [base_location] + list(retailer_locations)

        # Optimize route (base is at index 0)
        route, total_distance = self.optimize_route(all_locations, start_end_index=0)

        # Extract retailer indices (skip base at start and end)
        retailer_route = []
        for idx in route[1:-1]:  # Skip first (base) and last (base)
            retailer_route.append(idx - 1)  # Subtract 1 because base was at index 0

        # Calculate cumulative distances
        cumulative_distances = []
        current_distance = 0.0

        for i in range(len(route) - 1):
            dist = self.distance_calc.get_distance(
                all_locations[route[i]], all_locations[route[i + 1]]
            )
            current_distance += dist

            # Only add to cumulative if this is a retailer (not the final return to base)
            if i < len(route) - 2:
                retailer_idx = route[i + 1] - 1
                if retailer_idx >= 0:
                    cumulative_distances.append(current_distance)

        return retailer_route, cumulative_distances, total_distance

    def calculate_route_distance(
        self,
        base_location: tuple[float, float],
        retailer_locations: list[tuple[float, float]],
        visit_order: list[int],
    ) -> float:
        """Calculate total distance for a given route order.

        Args:
            base_location: (latitude, longitude) of staff base
            retailer_locations: List of retailer locations
            visit_order: Ordered indices of retailers to visit

        Returns:
            Total distance in km
        """
        if not visit_order:
            return 0.0

        total = 0.0

        # From base to first retailer
        total += self.distance_calc.get_distance(base_location, retailer_locations[visit_order[0]])

        # Between retailers
        for i in range(len(visit_order) - 1):
            total += self.distance_calc.get_distance(
                retailer_locations[visit_order[i]],
                retailer_locations[visit_order[i + 1]],
            )

        # Back to base
        total += self.distance_calc.get_distance(retailer_locations[visit_order[-1]], base_location)

        return total

    def check_route_feasibility(
        self,
        base_location: tuple[float, float],
        retailer_locations: list[tuple[float, float]],
    ) -> tuple[bool, float, str]:
        """Check if a route is feasible within constraints.

        Args:
            base_location: (latitude, longitude) of staff base
            retailer_locations: List of retailer locations

        Returns:
            Tuple of (is_feasible, distance, message)
        """
        if len(retailer_locations) > config.MAX_VISITS_PER_DAY:
            return (
                False,
                0.0,
                f"Too many visits: {len(retailer_locations)} > {config.MAX_VISITS_PER_DAY}",
            )

        # Calculate minimum possible distance (straight line with base)
        if not retailer_locations:
            return True, 0.0, "Empty route"

        # Optimize and check distance
        _, _, total_distance = self.optimize_daily_route_with_base(
            base_location, retailer_locations
        )

        if total_distance > config.MAX_DAILY_DISTANCE_KM:
            return (
                False,
                total_distance,
                f"Distance {total_distance:.1f}km exceeds limit {config.MAX_DAILY_DISTANCE_KM}km",
            )

        return True, total_distance, "Route feasible"

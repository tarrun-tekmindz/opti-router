"""Distance matrix calculation using Haversine formula with road factor."""

import logging
from typing import Optional

import numpy as np

import config

logger = logging.getLogger(__name__)


class DistanceMatrix:
    """Calculate distance matrices between geographic coordinates."""

    def __init__(self, road_factor: Optional[float] = None):
        """Initialize distance matrix calculator.

        Args:
            road_factor: Multiplier to convert straight-line to road distance
        """
        self.road_factor = road_factor or config.ROAD_FACTOR
        self.cache = {}

    def haversine_distance(self, lat1: float, lng1: float, lat2: float, lng2: float) -> float:
        """Calculate Haversine distance between two points in kilometers.

        Args:
            lat1: Latitude of point 1 in degrees
            lng1: Longitude of point 1 in degrees
            lat2: Latitude of point 2 in degrees
            lng2: Longitude of point 2 in degrees

        Returns:
            Distance in kilometers
        """
        # Convert to radians
        lat1_rad = np.radians(lat1)
        lat2_rad = np.radians(lat2)
        lng1_rad = np.radians(lng1)
        lng2_rad = np.radians(lng2)

        # Haversine formula
        dlat = lat2_rad - lat1_rad
        dlng = lng2_rad - lng1_rad

        a = np.sin(dlat / 2) ** 2 + np.cos(lat1_rad) * np.cos(lat2_rad) * np.sin(dlng / 2) ** 2
        c = 2 * np.arcsin(np.sqrt(a))

        # Distance in kilometers
        distance = config.EARTH_RADIUS_KM * c

        return distance

    def road_distance(self, lat1: float, lng1: float, lat2: float, lng2: float) -> float:
        """Calculate estimated road distance between two points.

        Uses Haversine distance multiplied by road factor to account for
        roads not being straight lines.

        Args:
            lat1: Latitude of point 1 in degrees
            lng1: Longitude of point 1 in degrees
            lat2: Latitude of point 2 in degrees
            lng2: Longitude of point 2 in degrees

        Returns:
            Estimated road distance in kilometers
        """
        straight_distance = self.haversine_distance(lat1, lng1, lat2, lng2)
        return straight_distance * self.road_factor

    def get_distance_matrix(
        self, locations: list[tuple[float, float]], use_cache: bool = True
    ) -> np.ndarray:
        """Calculate distance matrix for a list of locations.

        Args:
            locations: List of (latitude, longitude) tuples
            use_cache: Whether to use caching

        Returns:
            NxN numpy array of distances in kilometers
        """
        if not locations:
            return np.array([])

        # Create cache key
        cache_key = None
        if use_cache and config.ENABLE_DISTANCE_CACHE:
            cache_key = tuple(sorted(locations))
            if cache_key in self.cache:
                return self.cache[cache_key]

        n = len(locations)
        matrix = np.zeros((n, n))

        for i in range(n):
            for j in range(i + 1, n):
                lat1, lng1 = locations[i]
                lat2, lng2 = locations[j]
                distance = self.road_distance(lat1, lng1, lat2, lng2)
                matrix[i, j] = distance
                matrix[j, i] = distance

        # Cache if enabled
        if use_cache and config.ENABLE_DISTANCE_CACHE and cache_key is not None:
            if len(self.cache) < config.DISTANCE_CACHE_MAX_SIZE:
                self.cache[cache_key] = matrix.copy()

        return matrix

    def get_distance(self, loc1: tuple[float, float], loc2: tuple[float, float]) -> float:
        """Calculate distance between two locations.

        Args:
            loc1: (latitude, longitude) tuple for location 1
            loc2: (latitude, longitude) tuple for location 2

        Returns:
            Distance in kilometers
        """
        return self.road_distance(loc1[0], loc1[1], loc2[0], loc2[1])

    def get_total_route_distance(self, locations: list[tuple[float, float]]) -> float:
        """Calculate total distance for a route visiting all locations in order.

        Args:
            locations: List of (latitude, longitude) tuples in visit order

        Returns:
            Total route distance in kilometers
        """
        if len(locations) < 2:
            return 0.0

        total_distance = 0.0
        for i in range(len(locations) - 1):
            total_distance += self.get_distance(locations[i], locations[i + 1])

        return total_distance

    def get_cumulative_distances(self, locations: list[tuple[float, float]]) -> list[float]:
        """Calculate cumulative distances at each stop in a route.

        Args:
            locations: List of (latitude, longitude) tuples in visit order

        Returns:
            List of cumulative distances at each stop (first is always 0)
        """
        if not locations:
            return []

        cumulative = [0.0]
        total = 0.0

        for i in range(len(locations) - 1):
            total += self.get_distance(locations[i], locations[i + 1])
            cumulative.append(total)

        return cumulative

    def find_nearest(
        self, location: tuple[float, float], candidates: list[tuple[float, float]]
    ) -> tuple[int, float]:
        """Find the nearest candidate location to a given location.

        Args:
            location: (latitude, longitude) tuple
            candidates: List of (latitude, longitude) tuples

        Returns:
            Tuple of (index of nearest candidate, distance to it)
        """
        if not candidates:
            return -1, float("inf")

        min_distance = float("inf")
        nearest_idx = -1

        for i, candidate in enumerate(candidates):
            distance = self.get_distance(location, candidate)
            if distance < min_distance:
                min_distance = distance
                nearest_idx = i

        return nearest_idx, min_distance

    def filter_by_distance(
        self,
        location: tuple[float, float],
        candidates: list[tuple[float, float]],
        max_distance_km: float,
    ) -> list[tuple[int, float]]:
        """Filter candidate locations by maximum distance.

        Args:
            location: Reference (latitude, longitude) tuple
            candidates: List of candidate (latitude, longitude) tuples
            max_distance_km: Maximum distance in kilometers

        Returns:
            List of (index, distance) tuples for candidates within range
        """
        results = []
        for i, candidate in enumerate(candidates):
            distance = self.get_distance(location, candidate)
            if distance <= max_distance_km:
                results.append((i, distance))

        # Sort by distance
        results.sort(key=lambda x: x[1])
        return results

    def clear_cache(self):
        """Clear the distance cache."""
        self.cache.clear()
        logger.info("Distance cache cleared")


# Global instance for reuse
distance_calculator = DistanceMatrix()

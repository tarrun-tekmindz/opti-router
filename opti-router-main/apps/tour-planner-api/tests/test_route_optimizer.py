"""Tests for route optimizer module."""

import pytest

from src.route_optimizer import RouteOptimizer


class TestRouteOptimizer:
    """Test route optimization functionality."""

    def test_optimize_route_basic(self):
        """Test basic route optimization."""
        optimizer = RouteOptimizer()

        # Simple route: Delhi area
        locations = [
            (28.6139, 77.2090),  # Central Delhi
            (28.6329, 77.2195),  # Connaught Place
            (28.6472, 77.1890),  # Karol Bagh
        ]

        route, total_distance = optimizer.optimize_route(locations)

        # Should return a valid route
        assert len(route) == len(locations)
        assert total_distance > 0

    def test_optimize_daily_route_with_base(self):
        """Test daily route optimization with base location."""
        optimizer = RouteOptimizer()

        base = (28.6139, 77.2090)  # Staff base
        retailers = [
            (28.6329, 77.2195),
            (28.6472, 77.1890),
            (28.6200, 77.2300),
        ]

        visit_order, cumulative_distances, total_distance = (
            optimizer.optimize_daily_route_with_base(base, retailers)
        )

        # Should visit all retailers
        assert len(visit_order) == len(retailers)
        assert len(cumulative_distances) == len(retailers)
        assert total_distance > 0

    def test_calculate_route_distance(self):
        """Test distance calculation for a given route."""
        optimizer = RouteOptimizer()

        base = (28.6139, 77.2090)
        retailers = [
            (28.6329, 77.2195),
            (28.6472, 77.1890),
        ]

        distance = optimizer.calculate_route_distance(base, retailers, [0, 1])

        assert distance > 0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])

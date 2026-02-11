"""Tests for clustering module."""

import pytest

from src.clustering import TerritoryClustering
from src.models import RetailerBase, StaffBase


class TestTerritoryClustering:
    """Test territory clustering functionality."""

    def test_calculate_retailer_workload(self):
        """Test workload calculation for different classes."""
        clustering = TerritoryClustering()

        retailer_a = RetailerBase(
            retailer_id="RET001",
            name="Test Store",
            latitude=28.6,
            longitude=77.2,
            retailer_class="A",
            city="Delhi",
            state="Delhi",
        )

        retailer_b = RetailerBase(
            retailer_id="RET002",
            name="Test Store 2",
            latitude=28.6,
            longitude=77.2,
            retailer_class="B",
            city="Delhi",
            state="Delhi",
        )

        assert clustering.calculate_retailer_workload(retailer_a) == 2.0
        assert clustering.calculate_retailer_workload(retailer_b) == 1.0

    def test_assign_territories_basic(self):
        """Test basic territory assignment."""
        clustering = TerritoryClustering()

        # Create test data
        retailers = [
            RetailerBase(
                retailer_id=f"RET{i:03d}",
                name=f"Store {i}",
                latitude=28.6 + i * 0.01,
                longitude=77.2 + i * 0.01,
                retailer_class="A" if i < 5 else "B",
                city="Delhi",
                state="Delhi",
            )
            for i in range(20)
        ]

        staff = [
            StaffBase(
                staff_id="STF001",
                name="Staff 1",
                base_latitude=28.6,
                base_longitude=77.2,
                city="Delhi",
                state="Delhi",
            ),
            StaffBase(
                staff_id="STF002",
                name="Staff 2",
                base_latitude=28.65,
                base_longitude=77.25,
                city="Delhi",
                state="Delhi",
            ),
        ]

        assignments = clustering.assign_territories(
            retailers, staff, respect_existing=False
        )

        # All retailers should be assigned
        assert len(assignments) == len(retailers)

        # All assignments should be to valid staff
        for retailer_id, staff_id in assignments.items():
            assert staff_id in [s.staff_id for s in staff]

    def test_get_staff_retailers(self):
        """Test getting retailers assigned to a staff member."""
        clustering = TerritoryClustering()

        # Setup test assignments
        clustering.assignments = {
            "RET001": "STF001",
            "RET002": "STF001",
            "RET003": "STF002",
        }

        staff1_retailers = clustering.get_staff_retailers("STF001")
        assert len(staff1_retailers) == 2
        assert "RET001" in staff1_retailers
        assert "RET002" in staff1_retailers


if __name__ == "__main__":
    pytest.main([__file__, "-v"])

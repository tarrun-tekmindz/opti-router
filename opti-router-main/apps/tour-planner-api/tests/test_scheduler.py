"""Tests for scheduler module."""

import pytest

from src.models import RetailerBase, StaffBase
from src.scheduler import MonthlyScheduler


class TestMonthlyScheduler:
    """Test monthly scheduling functionality."""

    def test_create_schedule_basic(self):
        """Test basic schedule creation."""
        scheduler = MonthlyScheduler()

        # Create test data
        retailers = [
            RetailerBase(
                retailer_id=f"RET{i:03d}",
                name=f"Store {i}",
                latitude=28.6,
                longitude=77.2,
                retailer_class="A" if i < 2 else ("B" if i < 6 else "C"),
                city="Delhi",
                state="Delhi",
            )
            for i in range(10)
        ]

        staff = [
            StaffBase(
                staff_id="STF001",
                name="Staff 1",
                base_latitude=28.6,
                base_longitude=77.2,
                city="Delhi",
                state="Delhi",
            )
        ]

        assignments = {r.retailer_id: "STF001" for r in retailers}

        schedule = scheduler.create_schedule(
            retailers=retailers,
            staff=staff,
            assignments=assignments,
            month=3,
            year=2024,
            working_days=24,
        )

        # Check schedule structure
        assert "STF001" in schedule
        assert len(schedule["STF001"]) == 24

        # Check that retailers were scheduled
        total_scheduled = sum(len(day_retailers) for day_retailers in schedule["STF001"].values())
        assert total_scheduled > 0

    def test_schedule_respects_max_visits(self):
        """Test that schedule respects max visits per day constraint."""

        _scheduler = MonthlyScheduler()

        # Check that no day exceeds max visits
        # This would need a full schedule to verify
        pass


if __name__ == "__main__":
    pytest.main([__file__, "-v"])

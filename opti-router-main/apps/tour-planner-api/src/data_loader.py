"""Data loader module for loading and validating CSV inputs."""

import logging
from pathlib import Path
from typing import Optional

import pandas as pd

from src.models import RetailerBase, StaffBase

logger = logging.getLogger(__name__)


class DataLoader:
    """Load and validate retailer and staff data from CSV files."""

    def __init__(self):
        self.retailers: list[RetailerBase] = []
        self.staff: list[StaffBase] = []
        self.errors: list[str] = []

    def load_retailers(self, file_path: Path) -> tuple[int, int, list[str]]:
        """Load and validate retailers from CSV.

        Args:
            file_path: Path to retailers CSV file

        Returns:
            Tuple of (valid_count, invalid_count, error_messages)
        """
        logger.info(f"Loading retailers from {file_path}")
        self.retailers = []
        errors = []
        valid_count = 0
        invalid_count = 0

        try:
            df = pd.read_csv(file_path)
            logger.info(f"Found {len(df)} rows in retailers CSV")

            required_columns = [
                "retailer_id",
                "name",
                "latitude",
                "longitude",
                "class",
                "city",
                "state",
            ]
            missing_columns = [col for col in required_columns if col not in df.columns]

            if missing_columns:
                errors.append(f"Missing required columns: {missing_columns}")
                return 0, len(df), errors

            for idx, row in df.iterrows():
                row_num = idx + 2  # +2 for 1-indexing and header

                try:
                    # Validate required fields
                    if pd.isna(row["retailer_id"]) or str(row["retailer_id"]).strip() == "":
                        errors.append(f"Row {row_num}: Missing retailer_id")
                        invalid_count += 1
                        continue

                    if pd.isna(row["name"]) or str(row["name"]).strip() == "":
                        errors.append(f"Row {row_num}: Missing name")
                        invalid_count += 1
                        continue

                    # Validate latitude/longitude
                    lat = float(row["latitude"])
                    lng = float(row["longitude"])

                    if not (-90 <= lat <= 90):
                        errors.append(f"Row {row_num}: Invalid latitude {lat}")
                        invalid_count += 1
                        continue

                    if not (-180 <= lng <= 180):
                        errors.append(f"Row {row_num}: Invalid longitude {lng}")
                        invalid_count += 1
                        continue

                    # Validate class
                    retailer_class = str(row["class"]).strip().upper()
                    if retailer_class not in ["A", "B", "C"]:
                        errors.append(
                            f"Row {row_num}: Invalid class '{retailer_class}', must be A, B, or C"
                        )
                        invalid_count += 1
                        continue

                    # Create retailer object
                    retailer = RetailerBase(
                        retailer_id=str(row["retailer_id"]).strip(),
                        name=str(row["name"]).strip(),
                        latitude=lat,
                        longitude=lng,
                        retailer_class=retailer_class,
                        city=str(row["city"]).strip(),
                        state=str(row["state"]).strip(),
                        current_staff_id=str(row["current_staff_id"]).strip()
                        if "current_staff_id" in row and pd.notna(row["current_staff_id"])
                        else None,
                    )

                    self.retailers.append(retailer)
                    valid_count += 1

                except (ValueError, TypeError) as e:
                    errors.append(f"Row {row_num}: Data conversion error - {str(e)}")
                    invalid_count += 1
                except Exception as e:
                    errors.append(f"Row {row_num}: Validation error - {str(e)}")
                    invalid_count += 1

            logger.info(f"Loaded {valid_count} valid retailers, {invalid_count} invalid")

        except FileNotFoundError:
            errors.append(f"File not found: {file_path}")
        except pd.errors.EmptyDataError:
            errors.append("CSV file is empty")
        except Exception as e:
            errors.append(f"Error reading CSV: {str(e)}")

        self.errors.extend(errors)
        return valid_count, invalid_count, errors

    def load_staff(self, file_path: Path) -> tuple[int, int, list[str]]:
        """Load and validate staff from CSV.

        Args:
            file_path: Path to staff CSV file

        Returns:
            Tuple of (valid_count, invalid_count, error_messages)
        """
        logger.info(f"Loading staff from {file_path}")
        self.staff = []
        errors = []
        valid_count = 0
        invalid_count = 0

        try:
            df = pd.read_csv(file_path)
            logger.info(f"Found {len(df)} rows in staff CSV")

            required_columns = [
                "staff_id",
                "name",
                "base_latitude",
                "base_longitude",
                "city",
                "state",
            ]
            missing_columns = [col for col in required_columns if col not in df.columns]

            if missing_columns:
                errors.append(f"Missing required columns: {missing_columns}")
                return 0, len(df), errors

            for idx, row in df.iterrows():
                row_num = idx + 2

                try:
                    # Validate required fields
                    if pd.isna(row["staff_id"]) or str(row["staff_id"]).strip() == "":
                        errors.append(f"Row {row_num}: Missing staff_id")
                        invalid_count += 1
                        continue

                    if pd.isna(row["name"]) or str(row["name"]).strip() == "":
                        errors.append(f"Row {row_num}: Missing name")
                        invalid_count += 1
                        continue

                    # Validate latitude/longitude
                    lat = float(row["base_latitude"])
                    lng = float(row["base_longitude"])

                    if not (-90 <= lat <= 90):
                        errors.append(f"Row {row_num}: Invalid base_latitude {lat}")
                        invalid_count += 1
                        continue

                    if not (-180 <= lng <= 180):
                        errors.append(f"Row {row_num}: Invalid base_longitude {lng}")
                        invalid_count += 1
                        continue

                    # Create staff object
                    staff_member = StaffBase(
                        staff_id=str(row["staff_id"]).strip(),
                        name=str(row["name"]).strip(),
                        base_latitude=lat,
                        base_longitude=lng,
                        city=str(row["city"]).strip(),
                        state=str(row["state"]).strip(),
                    )

                    self.staff.append(staff_member)
                    valid_count += 1

                except (ValueError, TypeError) as e:
                    errors.append(f"Row {row_num}: Data conversion error - {str(e)}")
                    invalid_count += 1
                except Exception as e:
                    errors.append(f"Row {row_num}: Validation error - {str(e)}")
                    invalid_count += 1

            logger.info(f"Loaded {valid_count} valid staff members, {invalid_count} invalid")

        except FileNotFoundError:
            errors.append(f"File not found: {file_path}")
        except pd.errors.EmptyDataError:
            errors.append("CSV file is empty")
        except Exception as e:
            errors.append(f"Error reading CSV: {str(e)}")

        self.errors.extend(errors)
        return valid_count, invalid_count, errors

    def get_retailers_df(self) -> pd.DataFrame:
        """Get retailers as pandas DataFrame."""
        if not self.retailers:
            return pd.DataFrame()

        data = []
        for r in self.retailers:
            data.append(
                {
                    "retailer_id": r.retailer_id,
                    "name": r.name,
                    "latitude": r.latitude,
                    "longitude": r.longitude,
                    "class": r.retailer_class,
                    "city": r.city,
                    "state": r.state,
                    "current_staff_id": r.current_staff_id,
                }
            )
        return pd.DataFrame(data)

    def get_staff_df(self) -> pd.DataFrame:
        """Get staff as pandas DataFrame."""
        if not self.staff:
            return pd.DataFrame()

        data = []
        for s in self.staff:
            data.append(
                {
                    "staff_id": s.staff_id,
                    "name": s.name,
                    "base_latitude": s.base_latitude,
                    "base_longitude": s.base_longitude,
                    "city": s.city,
                    "state": s.state,
                }
            )
        return pd.DataFrame(data)

    def get_retailer_by_id(self, retailer_id: str) -> Optional[RetailerBase]:
        """Get retailer by ID."""
        for r in self.retailers:
            if r.retailer_id == retailer_id:
                return r
        return None

    def get_staff_by_id(self, staff_id: str) -> Optional[StaffBase]:
        """Get staff by ID."""
        for s in self.staff:
            if s.staff_id == staff_id:
                return s
        return None

    def validate_cross_references(self) -> list[str]:
        """Validate cross-references between retailers and staff.

        Returns:
            List of error messages
        """
        errors = []

        # Check that current_staff_id references exist
        staff_ids = {s.staff_id for s in self.staff}
        for retailer in self.retailers:
            if retailer.current_staff_id and retailer.current_staff_id not in staff_ids:
                errors.append(
                    f"Retailer {retailer.retailer_id}: current_staff_id '{retailer.current_staff_id}' not found"
                )

        return errors

    def get_stats(self) -> dict:
        """Get data loading statistics."""
        return {
            "total_retailers": len(self.retailers),
            "total_staff": len(self.staff),
            "class_distribution": self._get_class_distribution(),
            "cities": list(set(r.city for r in self.retailers)),
            "errors": len(self.errors),
        }

    def _get_class_distribution(self) -> dict[str, int]:
        """Get retailer class distribution."""
        distribution = {"A": 0, "B": 0, "C": 0}
        for r in self.retailers:
            if r.retailer_class in distribution:
                distribution[r.retailer_class] += 1
        return distribution

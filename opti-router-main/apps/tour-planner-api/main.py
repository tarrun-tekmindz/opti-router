#!/usr/bin/env python3
"""CLI entry point for running the complete tour plan optimization pipeline."""

import argparse
import logging
import sys
from datetime import datetime
from pathlib import Path

import config
from src.constraints import ConstraintValidator
from src.data_loader import DataLoader
from src.pipeline import OptimizationPipeline

# Configure logging
logging.basicConfig(level=logging.INFO, format=config.LOG_FORMAT)
logger = logging.getLogger(__name__)


def main():
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(
        description="Tour Plan Optimization - Generate optimized monthly tour plans",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Generate sample data first
  python generate_sample_data.py

  # Run optimization with default settings
  python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv --output output/

  # Run for specific month with custom constraints
  python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv \\
                 --month 3 --year 2024 --max-visits 8 --max-distance 40 --output output/
        """,
    )

    # Input files
    parser.add_argument(
        "--retailers", "-r", type=str, required=True, help="Path to retailers CSV file"
    )
    parser.add_argument(
        "--staff", "-s", type=str, required=True, help="Path to staff CSV file"
    )

    # Output
    parser.add_argument(
        "--output",
        "-o",
        type=str,
        default="output/",
        help="Output directory for results (default: output/)",
    )

    # Date settings
    parser.add_argument(
        "--month",
        "-m",
        type=int,
        default=datetime.now().month,
        help="Month number (1-12, default: current month)",
    )
    parser.add_argument(
        "--year",
        "-y",
        type=int,
        default=datetime.now().year,
        help="Year (default: current year)",
    )

    # Constraint settings
    parser.add_argument(
        "--max-visits",
        type=int,
        default=config.MAX_VISITS_PER_DAY,
        help=f"Maximum visits per day (default: {config.MAX_VISITS_PER_DAY})",
    )
    parser.add_argument(
        "--max-distance",
        type=float,
        default=config.MAX_DAILY_DISTANCE_KM,
        help=f"Maximum daily distance in km (default: {config.MAX_DAILY_DISTANCE_KM})",
    )
    parser.add_argument(
        "--road-factor",
        type=float,
        default=config.ROAD_FACTOR,
        help=f"Road distance factor (default: {config.ROAD_FACTOR})",
    )

    # Other options
    parser.add_argument(
        "--verbose", "-v", action="store_true", help="Enable verbose logging"
    )
    parser.add_argument(
        "--validate-only",
        action="store_true",
        help="Only validate input data, do not run optimization",
    )

    args = parser.parse_args()

    # Set verbose logging
    if args.verbose:
        logging.getLogger().setLevel(logging.DEBUG)

    # Validate input files exist
    retailers_path = Path(args.retailers)
    staff_path = Path(args.staff)

    if not retailers_path.exists():
        logger.error(f"Retailers file not found: {retailers_path}")
        sys.exit(1)

    if not staff_path.exists():
        logger.error(f"Staff file not found: {staff_path}")
        sys.exit(1)

    # Create output directory
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    logger.info("=" * 60)
    logger.info("Tour Plan Optimization Pipeline")
    logger.info("=" * 60)
    logger.info("Input files:")
    logger.info(f"  Retailers: {retailers_path}")
    logger.info(f"  Staff: {staff_path}")
    logger.info(f"Output directory: {output_dir}")
    logger.info(f"Schedule: {args.month}/{args.year}")
    logger.info("Constraints:")
    logger.info(f"  Max visits per day: {args.max_visits}")
    logger.info(f"  Max daily distance: {args.max_distance} km")
    logger.info(f"  Road factor: {args.road_factor}")
    logger.info("=" * 60)

    # Step 1: Load data
    logger.info("\n[1/5] Loading and validating input data...")
    loader = DataLoader()

    valid_retailers, invalid_retailers, retailer_errors = loader.load_retailers(
        retailers_path
    )
    valid_staff, invalid_staff, staff_errors = loader.load_staff(staff_path)

    logger.info(f"  Loaded {valid_retailers} retailers ({invalid_retailers} invalid)")
    logger.info(f"  Loaded {valid_staff} staff members ({invalid_staff} invalid)")

    if invalid_retailers > 0:
        logger.warning(f"  Retailer errors: {retailer_errors[:3]}")
    if invalid_staff > 0:
        logger.warning(f"  Staff errors: {staff_errors[:3]}")

    if valid_retailers == 0 or valid_staff == 0:
        logger.error("No valid data to process. Exiting.")
        sys.exit(1)

    # Validate cross-references
    cross_ref_errors = loader.validate_cross_references()
    if cross_ref_errors:
        logger.warning(f"Cross-reference validation errors: {cross_ref_errors[:3]}")

    # Data quality validation
    validator = ConstraintValidator()
    is_valid, errors = validator.validate_retailer_data(loader.retailers)
    if not is_valid:
        logger.error(f"Retailer validation failed: {errors}")
        sys.exit(1)

    is_valid, errors = validator.validate_staff_data(loader.staff)
    if not is_valid:
        logger.error(f"Staff validation failed: {errors}")
        sys.exit(1)

    logger.info("  Data validation passed!")

    if args.validate_only:
        logger.info("\nValidation complete. Exiting without optimization.")
        sys.exit(0)

    # Step 2-5: Run optimization pipeline
    logger.info("\n[2-5] Running optimization pipeline...")

    pipeline = OptimizationPipeline()

    def progress_callback(status, progress, step):
        """Print progress updates."""
        logger.info(f"  [{progress}%] {step}")

    result = pipeline.run_optimization(
        retailers=loader.retailers,
        staff=loader.staff,
        month=args.month,
        year=args.year,
        max_visits_per_day=args.max_visits,
        max_distance_km=args.max_distance,
        road_factor=args.road_factor,
        progress_callback=progress_callback,
    )

    if result.status == "failed":
        logger.error(f"\nOptimization failed: {result.error_message}")
        sys.exit(1)

    # Print summary
    logger.info("\n" + "=" * 60)
    logger.info("Optimization Complete!")
    logger.info("=" * 60)
    logger.info(f"Run ID: {result.run_id}")
    logger.info(f"Total retailers: {len(result.retailers)}")
    logger.info(f"Total staff: {len(result.staff)}")
    logger.info(f"Violations: {len(result.violations)}")
    logger.info(f"Warnings: {len(result.warnings)}")
    logger.info(f"Unscheduled: {len(result.unscheduled)}")

    # Print workload distribution
    logger.info("\nWorkload Distribution:")
    for staff_id, workload in result.assignments.items():
        pass  # Would need to calculate actual workload

    # Export results
    logger.info("\n[Export] Saving results...")

    excel_path = pipeline.export_results(
        run_id=result.run_id, output_dir=output_dir, format="excel"
    )

    if excel_path:
        logger.info(f"  Excel export: {excel_path}")

    logger.info("\n" + "=" * 60)
    logger.info("Done!")
    logger.info("=" * 60)


if __name__ == "__main__":
    main()

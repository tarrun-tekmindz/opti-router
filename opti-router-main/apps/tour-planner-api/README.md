# Tour Plan Optimization Backend API

A complete Tour Plan Optimization system built with Python and FastAPI that generates optimized monthly tour plans for field staff visiting retailers across India.

## Workspace Usage

From the repo root you can run scripts via bun:

```bash
bun --filter ./apps/tour-planner-api dev
bun --filter ./apps/tour-planner-api start
bun --filter ./apps/tour-planner-api test
```

## Features

- **Territory Assignment**: Automatic geographic clustering with workload balancing
- **Monthly Scheduling**: Class-based visit frequency scheduling (A: 2x/month, B: 1x/month, C: 1x/2months)
- **Route Optimization**: TSP solver using Google OR-Tools for optimal daily routes
- **Distance Calculation**: Haversine formula with configurable road factor
- **Business Rules**: Enforced constraints (max visits/day, max distance/day, working days)
- **Export Formats**: Excel, CSV, and JSON exports
- **REST API**: Full FastAPI-based REST API with OpenAPI documentation
- **CLI Tool**: Command-line interface for batch processing
- **Package Management**: Powered by [uv](https://docs.astral.sh/uv/) for fast, reliable Python package management

## Project Structure

```
tour-planer-api/
├── README.md                  # This file
├── pyproject.toml             # Project configuration & dependencies (uv)
├── uv.lock                    # Lock file for reproducible builds
├── package.json               # Task runner scripts
├── config.py                  # All configurable parameters
├── main.py                    # CLI entry point
├── server.py                  # FastAPI server entry point
├── generate_sample_data.py    # Generate realistic test data
├── data/                      # Sample data directory
│   ├── sample_retailers.csv
│   └── sample_staff.csv
├── src/                       # Core modules
│   ├── models.py              # Pydantic models
│   ├── data_loader.py         # CSV loading and validation
│   ├── clustering.py          # Territory assignment (K-Means)
│   ├── scheduler.py           # Monthly scheduling
│   ├── route_optimizer.py     # TSP solver (OR-Tools)
│   ├── distance_matrix.py     # Distance calculations
│   ├── constraints.py         # Business rule validation
│   ├── export.py              # Export to Excel/CSV
│   └── pipeline.py            # Orchestration
├── api/                       # FastAPI application
│   ├── app.py                 # App initialization
│   ├── dependencies.py        # Shared dependencies
│   └── routes/
│       ├── upload.py          # File upload endpoints
│       ├── optimize.py        # Optimization endpoints
│       ├── tour_plans.py      # Tour plan queries
│       ├── staff.py           # Staff management
│       ├── retailers.py       # Retailer management
│       └── export.py          # Export endpoints
└── tests/                     # Test suite
    ├── test_clustering.py
    ├── test_scheduler.py
    ├── test_route_optimizer.py
    └── test_api.py
```

## Installation

### Prerequisites

- Python 3.9+
- [uv](https://docs.astral.sh/uv/getting-started/installation/) - Fast Python package installer

### Setup

1. **Install uv (if not already installed):**
```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

2. **Install dependencies:**
```bash
uv sync
```

Or using the task runner:
```bash
# Using npm/bun scripts
bun install        # or: npm run install

# Or directly
uv sync
```

3. **Generate sample data:**
```bash
uv run python generate_sample_data.py
```

Or:
```bash
bun generate-data
```

This creates:
- `data/sample_retailers.csv` - 500 retailers across 6 Indian cities
- `data/sample_staff.csv` - 20 field staff members

## Usage

### Available Scripts

The project includes convenient npm/bun scripts for common tasks:

```bash
# Install dependencies
bun install

# Development server (with auto-reload)
bun dev

# Production server
bun start

# Generate sample data
bun generate-data

# Run optimization CLI
bun optimize -- --retailers data/sample_retailers.csv --staff data/sample_staff.csv --output output/

# Run tests
bun test
bun test:watch      # Watch mode

# Code quality
bun lint
bun lint:fix
bun format

# Clean build artifacts
bun clean
```

### Command Line Interface (CLI)

Run the complete optimization pipeline from the command line:

```bash
# Basic usage
uv run python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv --output output/

# Custom month and year
uv run python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv \
                      --month 3 --year 2024 --output output/

# Custom constraints
uv run python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv \
                      --max-visits 8 --max-distance 40 --road-factor 1.5 \
                      --output output/

# Validate data only
uv run python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv \
                      --validate-only

# Verbose logging
uv run python main.py --retailers data/sample_retailers.csv --staff data/sample_staff.csv \
                      --verbose --output output/
```

### FastAPI Server

Start the REST API server:

```bash
# Development (with auto-reload)
uv run uvicorn api.app:app --reload --port 8000

# Production
uv run uvicorn api.app:app --port 8000
```

Or using task runner:
```bash
bun dev    # Development
bun start  # Production
```

The API will be available at `http://localhost:8000`

**Documentation:**
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### API Endpoints

#### Upload & Data Management
```
POST   /api/upload/retailers          # Upload retailers CSV
POST   /api/upload/staff              # Upload staff CSV
GET    /api/retailers                 # List retailers (paginated)
GET    /api/retailers/{id}            # Get retailer details
GET    /api/staff                     # List staff (paginated)
GET    /api/staff/{id}               # Get staff details
GET    /api/map/retailers            # Get retailers as GeoJSON
```

#### Optimization
```
POST   /api/optimize                  # Trigger optimization
GET    /api/optimize/{run_id}/status  # Check optimization status
GET    /api/optimize/{run_id}/result  # Get optimization result
```

#### Tour Plans
```
GET    /api/tour-plans/{run_id}/summary
GET    /api/tour-plans/{run_id}/staff/{staff_id}
GET    /api/tour-plans/{run_id}/staff/{staff_id}/day/{day_number}
GET    /api/tour-plans/{run_id}/stats
GET    /api/tour-plans/{run_id}/territories
```

#### Export
```
GET    /api/export/{run_id}/excel
GET    /api/export/{run_id}/staff/{staff_id}
GET    /api/export/{run_id}/all-staff-zip
```

## Input Data Format

### retailers.csv
```csv
retailer_id,name,latitude,longitude,class,city,state,current_staff_id
RET00001,Connaught Place Store,28.6329,77.2195,A,Delhi,Delhi,
RET00002,Karol Bagh Market,28.6472,77.1890,B,Delhi,Delhi,STF001
...
```

**Fields:**
- `retailer_id`: Unique identifier
- `name`: Retailer name
- `latitude`, `longitude`: Geographic coordinates
- `class`: A, B, or C (visit frequency)
- `city`, `state`: Location
- `current_staff_id`: Optional existing assignment

### staff.csv
```csv
staff_id,name,base_latitude,base_longitude,city,state
STF001,Rajesh Kumar,28.6139,77.2090,Delhi,Delhi
STF002,Priya Sharma,28.6329,77.2195,Delhi,Delhi
...
```

**Fields:**
- `staff_id`: Unique identifier
- `name`: Staff member name
- `base_latitude`, `base_longitude`: Starting location
- `city`, `state`: Base location

## Business Rules

### Visit Frequency by Class
- **A Class**: 2 visits per month (spread ~15 days apart)
- **B Class**: 1 visit per month
- **C Class**: 1 visit every 2 months (alternate months based on retailer_id)

### Daily Constraints
- Maximum visits per day: 10 (configurable)
- Maximum daily travel distance: 50 km (configurable)
- Staff starts and ends at base location
- Working days: Monday to Saturday (24 days/month after buffer)

### Territory Assignment
- Each retailer assigned to exactly one staff member
- Geographic clustering to minimize travel
- Workload balancing within 20% of average
- Flag retailers >100km from any staff base as unservable

## Configuration

All parameters are configurable in `config.py`:

```python
# Business rules
VISIT_FREQUENCY = {'A': 2, 'B': 1, 'C': 0.5}
MAX_VISITS_PER_DAY = 10
MAX_DAILY_DISTANCE_KM = 50.0
ROAD_FACTOR = 1.4  # Multiplier for straight-line to road distance

# Scheduling
DEFAULT_WORKING_DAYS = 24
A_CLASS_MIN_GAP_DAYS = 12

# Clustering
MAX_WORKLOAD_IMBALANCE_PERCENT = 20

# API
API_PREFIX = "/api"
CORS_ORIGINS = ["http://localhost:3000", "http://localhost:5173"]
```

## Algorithm Overview

### Step 1: Territory Assignment (clustering.py)
1. Load existing assignments if provided
2. Use K-Means clustering on retailer coordinates
3. Assign clusters to nearest staff member
4. Rebalance workloads by moving boundary retailers
5. Flag unservable retailers (>100km from base)

### Step 2: Monthly Scheduling (scheduler.py)
1. Place A-class retailers: visit 1 in days 1-12, visit 2 in days 13-24
2. Fill B-class retailers into available slots
3. Fill C-class retailers (odd/even months based on ID)
4. Geographically group retailers per day
5. Validate and fix constraint violations

### Step 3: Route Optimization (route_optimizer.py)
1. For each day's 8-10 stops, solve TSP
2. Use Google OR-Tools with fallback to nearest-neighbor
3. Include staff base as start and end point
4. Return ordered route with cumulative distances

### Step 4: Distance Calculation (distance_matrix.py)
1. Haversine formula for straight-line distance
2. Apply road factor (default 1.4x) for realistic road distance
3. Cache distance matrices per territory

### Step 5: Validation (constraints.py)
1. Validate visit frequency compliance
2. Check daily constraints (visits, distance)
3. Verify territory assignments
4. Check workload balance

## Export Formats

### Excel Export
Multi-sheet Excel file with:
- **Summary**: Staff-wise summary statistics
- **Tour Plan**: Day-wise detailed schedule with routes
- **Unserved**: List of retailers that couldn't be scheduled

### CSV Export
Individual CSV files per staff member with:
- Day number, visit order
- Retailer details
- Geographic coordinates

### JSON API Response
Complete tour plan as JSON with:
- Staff details
- Day-by-day schedules
- Route coordinates for map rendering
- Statistics and summaries

## Testing

Run tests with pytest:

```bash
# Using task runner
bun test
bun test:watch    # Watch mode

# Or directly with uv
uv run pytest tests/

# Run specific test file
uv run pytest tests/test_clustering.py -v
```

## UV Commands Reference

Common `uv` commands for this project:

```bash
# Install/sync dependencies
uv sync

# Install without dev dependencies
uv sync --no-dev

# Run Python scripts
uv run python generate_sample_data.py

# Run with module
uv run python -m pytest

# Add new dependency
uv add pandas

# Add dev dependency
uv add --dev pytest

# Update lock file
uv lock

# Show dependency tree
uv tree
```

## Key Libraries

- **FastAPI**: Modern, fast web framework
- **scikit-learn**: K-Means clustering
- **Google OR-Tools**: TSP optimization
- **pandas**: Data manipulation
- **numpy**: Numerical computing
- **openpyxl**: Excel export
- **Pydantic**: Data validation
- **uv**: Fast Python package management

## Performance Notes

- Distance matrix caching per territory
- OR-Tools for routes up to 100 stops
- Nearest-neighbor fallback for larger routes
- Async API endpoints for long-running optimization
- Results stored in memory (configurable cleanup)
- uv for fast dependency resolution and installation

## Troubleshooting

### Common Issues

**Issue**: uv command not found
**Solution**: Install uv with `curl -LsSf https://astral.sh/uv/install.sh | sh`

**Issue**: Import errors after setup
**Solution**: Run `uv sync` to ensure virtual environment is up to date

**Issue**: Distance calculations seem too low/high
**Solution**: Adjust `ROAD_FACTOR` in config.py (default 1.4 for Indian roads)

**Issue**: Too many unscheduled retailers
**Solution**: Increase `MAX_VISITS_PER_DAY` or `MAX_DAILY_DISTANCE_KM` in config

**Issue**: Workload imbalance
**Solution**: Adjust `MAX_WORKLOAD_IMBALANCE_PERCENT` or add more staff

### Performance Tuning

For large datasets (1000+ retailers):
1. Increase `KMEANS_MAX_ITER` for better clustering
2. Use smaller `ORTOOLS_TIME_LIMIT_SECONDS` for faster TSP
3. Enable distance caching (`ENABLE_DISTANCE_CACHE = True`)

## License

MIT License

## Support

For issues or questions, please open an issue on the repository.

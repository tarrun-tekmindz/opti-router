"""Configuration module for Tour Plan Optimization Backend.

All configurable parameters are defined here for easy customization.
"""

# =============================================================================
# Business Rules Configuration
# =============================================================================

# Visit frequency by retailer class (visits per month)
VISIT_FREQUENCY = {
    "A": 2,  # A Class: 2 visits per month
    "B": 1,  # B Class: 1 visit per month
    "C": 0.5,  # C Class: 1 visit every 2 months (0.5 per month on average)
}

# Time gap requirements for A-class retailers (days between visits)
A_CLASS_MIN_GAP_DAYS = 12
A_CLASS_MAX_GAP_DAYS = 18

# Daily constraints
MAX_VISITS_PER_DAY = 10
MIN_VISITS_PER_DAY = 1
MAX_DAILY_DISTANCE_KM = 50.0
MAX_TRAVEL_TIME_HOURS = 8.0

# Working schedule
WORKING_DAYS_PER_WEEK = 6  # Monday to Saturday
MONTH_BUFFER_DAYS = 2
DEFAULT_WORKING_DAYS = 24  # 26 days - 2 buffer days

# Territory assignment constraints
MAX_WORKLOAD_IMBALANCE_PERCENT = 20  # Maximum 20% difference from average
MIN_DISTANCE_TO_STAFF_KM = 100.0  # Retailers beyond this are flagged unservable

# =============================================================================
# Distance Calculation Configuration
# =============================================================================

# Road factor to convert straight-line (Haversine) distance to road distance
# Accounts for roads not being straight lines
ROAD_FACTOR = 1.4

# Earth's radius in kilometers (for Haversine formula)
EARTH_RADIUS_KM = 6371.0

# =============================================================================
# Clustering Configuration
# =============================================================================

# K-Means clustering parameters
KMEANS_RANDOM_STATE = 42
KMEANS_MAX_ITER = 300
KMEANS_N_INIT = 10

# Rebalancing parameters
REBALANCE_MAX_ITERATIONS = 10
REBALANCE_BATCH_SIZE = 5  # Number of retailers to move per rebalancing iteration

# =============================================================================
# Route Optimization Configuration
# =============================================================================

# OR-Tools solver parameters
ORTOOLS_TIME_LIMIT_SECONDS = 1  # Maximum time to spend solving TSP per route
ORTOOLS_FIRST_SOLUTION_STRATEGY = "PATH_CHEAPEST_ARC"
ORTOOLS_LOCAL_SEARCH_METAHEURISTIC = "GUIDED_LOCAL_SEARCH"

# For routes with <= this many stops, skip metaheuristic and just use first solution
ORTOOLS_FAST_THRESHOLD = 8

# Fallback nearest-neighbor parameters
NN_MAX_ITERATIONS = 1000

# =============================================================================
# Sample Data Generation Configuration
# =============================================================================

# Cities for sample data generation
INDIAN_CITIES: list[tuple[str, str, float, float]] = [
    ("Mumbai", "Maharashtra", 19.0760, 72.8777),
    ("Delhi", "Delhi", 28.6139, 77.2090),
    ("Bangalore", "Karnataka", 12.9716, 77.5946),
    ("Chennai", "Tamil Nadu", 13.0827, 80.2707),
    ("Hyderabad", "Telangana", 17.3850, 78.4867),
    ("Kolkata", "West Bengal", 22.5726, 88.3639),
]

# Sample data parameters
NUM_RETAILERS = 500
NUM_STAFF = 20
RETAILERS_PER_CITY_MIN = 60
RETAILERS_PER_CITY_MAX = 100

# Cluster distribution within cities (market areas)
CLUSTERS_PER_CITY_MIN = 15
CLUSTERS_PER_CITY_MAX = 20
CLUSTER_SPREAD_KM = 0.5  # Standard deviation for retailer locations within cluster

# Retailer class distribution
RETAILER_CLASS_DISTRIBUTION = {
    "A": 0.20,  # 20% A-class
    "B": 0.40,  # 40% B-class
    "C": 0.40,  # 40% C-class
}

# =============================================================================
# API Configuration
# =============================================================================

API_PREFIX = "/api"
API_TITLE = "Tour Plan Optimization API"
API_DESCRIPTION = (
    "API for generating optimized monthly tour plans for field staff visiting retailers"
)
API_VERSION = "1.0.0"

# CORS configuration
CORS_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_METHODS = ["*"]
CORS_ALLOW_HEADERS = ["*"]

# =============================================================================
# Export Configuration
# =============================================================================

EXPORT_EXCEL_SHEETS = ["Summary", "Tour Plan", "Unserved"]
EXPORT_DATE_FORMAT = "%Y-%m-%d"
EXPORT_DECIMAL_PLACES = 2

# CSV export settings
CSV_ENCODING = "utf-8"
CSV_DELIMITER = ","

# =============================================================================
# Logging Configuration
# =============================================================================

LOG_FORMAT = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
LOG_LEVEL = "INFO"
LOG_FILE = "tour_planner.log"

# =============================================================================
# Optimization Pipeline Configuration
# =============================================================================

# Progress tracking update interval (seconds)
PROGRESS_UPDATE_INTERVAL = 1.0

# Maximum time for full optimization (seconds)
MAX_OPTIMIZATION_TIME_SECONDS = 300

# Cache configuration
ENABLE_DISTANCE_CACHE = True
DISTANCE_CACHE_MAX_SIZE = 1000

# Database configuration
# Path to local SQLite/D1 database for data synchronization
IMPORT_DB_PATH = "../tour-planner/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/"

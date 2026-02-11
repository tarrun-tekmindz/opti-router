"""Pydantic models for request/response validation and data structures."""

from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator


def to_camel(string: str) -> str:
    """Convert snake_case to camelCase."""
    parts = string.split("_")
    return parts[0] + "".join(word.capitalize() for word in parts[1:])


class CamelCaseModel(BaseModel):
    """Base model with camelCase alias generator."""

    class Config:
        alias_generator = to_camel
        populate_by_name = True


# =============================================================================
# Retailer Models
# =============================================================================


class RetailerBase(CamelCaseModel):
    """Base retailer model."""

    retailer_id: str
    name: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    retailer_class: str = Field(..., alias="class", pattern="^[ABC]$")
    city: str
    state: str
    current_staff_id: Optional[str] = None


class RetailerResponse(RetailerBase):
    """Retailer response model."""

    assigned_staff_id: Optional[str] = None
    distance_to_base_km: Optional[float] = None

    class Config:
        from_attributes = True


class RetailerListResponse(CamelCaseModel):
    """Paginated retailer list response."""

    success: bool = True
    data: list[RetailerResponse]
    total: int
    page: int
    page_size: int
    error: Optional[str] = None


# =============================================================================
# Staff Models
# =============================================================================


class StaffBase(CamelCaseModel):
    """Base staff model."""

    staff_id: str
    name: str
    base_latitude: float = Field(..., ge=-90, le=90)
    base_longitude: float = Field(..., ge=-180, le=180)
    city: str
    state: str


class StaffResponse(StaffBase):
    """Staff response model with additional info."""

    assigned_retailer_count: int = 0
    total_monthly_visits: float = 0.0

    class Config:
        from_attributes = True


class StaffListResponse(CamelCaseModel):
    """Paginated staff list response."""

    success: bool = True
    data: list[StaffResponse]
    total: int
    page: int
    page_size: int
    error: Optional[str] = None


# =============================================================================
# Optimization Request/Response Models
# =============================================================================


class OptimizationRequest(CamelCaseModel):
    """Request body for triggering optimization."""

    month: int = Field(..., ge=1, le=12)
    year: int = Field(..., ge=2020, le=2100)
    max_visits_per_day: int = Field(default=10, ge=1, le=20)
    max_distance_km: float = Field(default=50.0, ge=10.0, le=200.0)
    road_factor: float = Field(default=1.4, ge=1.0, le=2.0)

    @field_validator("month")
    @classmethod
    def validate_month(cls, v):
        if not 1 <= v <= 12:
            raise ValueError("Month must be between 1 and 12")
        return v


class OptimizationStatus(CamelCaseModel):
    """Optimization run status."""

    run_id: str
    status: str = Field(..., pattern="^(running|completed|failed)$")
    progress: int = Field(..., ge=0, le=100)
    current_step: str
    error_message: Optional[str] = None


class OptimizationResult(CamelCaseModel):
    """Complete optimization result."""

    run_id: str
    status: str
    month: int
    year: int
    total_retailers: int
    total_staff: int
    completed_at: Optional[str] = None
    error_message: Optional[str] = None


# =============================================================================
# Tour Plan Models
# =============================================================================


class VisitDetail(CamelCaseModel):
    """Single visit detail."""

    retailer_id: str
    name: str
    retailer_class: str = Field(..., alias="class")
    latitude: float
    longitude: float
    visit_order: int
    distance_from_prev_km: float
    cumulative_distance_km: float


class DayPlan(CamelCaseModel):
    """Plan for a single day."""

    day_number: int
    date: Optional[str] = None
    retailers: list[VisitDetail]
    total_distance_km: float
    num_visits: int


class StaffTourPlan(CamelCaseModel):
    """Complete month plan for one staff member."""

    staff: StaffResponse
    days: list[DayPlan]
    total_visits: int
    total_distance_km: float
    avg_daily_distance_km: float


class StaffTourPlanResponse(CamelCaseModel):
    """Response wrapper for staff tour plan."""

    success: bool = True
    data: Optional[StaffTourPlan] = None
    error: Optional[str] = None


class TourPlanSummary(CamelCaseModel):
    """Per-staff summary in tour plan."""

    staff_id: str
    staff_name: str
    total_retailers: int
    total_visits: int
    avg_daily_distance_km: float
    max_daily_distance_km: float
    unserved_count: int


class TourPlanSummaryResponse(CamelCaseModel):
    """Response wrapper for tour plan summary."""

    success: bool = True
    data: list[TourPlanSummary]
    total_staff: int
    error: Optional[str] = None


class DayPlanDetailResponse(CamelCaseModel):
    """Single day detail response with route polyline."""

    success: bool = True
    data: Optional[DayPlan] = None
    route_coordinates: list[list[float]] = []  # [[lat, lng], ...]
    error: Optional[str] = None


# =============================================================================
# Statistics Models
# =============================================================================


class ClassCoverage(CamelCaseModel):
    """Class-wise coverage statistics."""

    a_coverage: float
    b_coverage: float
    c_coverage: float


class WorkloadDistribution(CamelCaseModel):
    """Staff workload distribution."""

    staff_id: str
    staff_name: str
    total_visits: int


class StatsResponse(CamelCaseModel):
    """Complete statistics response."""

    success: bool = True
    data: Optional[dict[str, Any]] = None
    total_retailers: int
    served: int
    unserved: int
    class_coverage: ClassCoverage
    avg_daily_distance_km: float
    workload_distribution: list[WorkloadDistribution]
    error: Optional[str] = None


# =============================================================================
# Territory Models
# =============================================================================


class TerritoryData(CamelCaseModel):
    """Territory data for map rendering."""

    staff_id: str
    staff_name: str
    base_latitude: float
    base_longitude: float
    retailer_count: int
    retailer_locations: list[dict[str, Any]]  # [{lat, lng, class, retailer_id}]
    convex_hull: list[list[float]]  # [[lat, lng], ...]


class TerritoriesResponse(CamelCaseModel):
    """Response wrapper for territories."""

    success: bool = True
    data: list[TerritoryData]
    error: Optional[str] = None


# =============================================================================
# Route Models
# =============================================================================


class RouteData(CamelCaseModel):
    """Route data for map rendering."""

    staff_id: str
    day_number: int
    coordinates: list[list[float]]  # [[lat, lng], ...]
    total_distance_km: float


class RouteResponse(CamelCaseModel):
    """Response wrapper for route."""

    success: bool = True
    data: Optional[RouteData] = None
    error: Optional[str] = None


# =============================================================================
# Map Data Models
# =============================================================================


class MapRetailerPoint(CamelCaseModel):
    """Single retailer point for map."""

    type: str = "Feature"
    geometry: dict[str, Any]
    properties: dict[str, Any]


class MapRetailersResponse(CamelCaseModel):
    """GeoJSON FeatureCollection response."""

    success: bool = True
    data: dict[str, Any]  # GeoJSON FeatureCollection
    total: int
    error: Optional[str] = None


# =============================================================================
# Upload Response Models
# =============================================================================


class UploadResponse(CamelCaseModel):
    """Response for file uploads."""

    success: bool = True
    message: str
    total_records: int
    valid_records: int
    invalid_records: int
    errors: list[str] = []


# =============================================================================
# Error Response Model
# =============================================================================


class ErrorResponse(CamelCaseModel):
    """Standard error response."""

    success: bool = False
    error: str
    details: Optional[str] = None

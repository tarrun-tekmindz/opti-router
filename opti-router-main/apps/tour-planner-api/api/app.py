"""FastAPI application initialization and middleware."""

import logging

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

import config
from api.dependencies import get_data_store
from api.routes import export, optimize, retailers, staff, tour_plans, upload

# Configure logging
logging.basicConfig(level=getattr(logging, config.LOG_LEVEL), format=config.LOG_FORMAT)

logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title=config.API_TITLE,
    description=config.API_DESCRIPTION,
    version=config.API_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=config.CORS_ALLOW_CREDENTIALS,
    allow_methods=config.CORS_ALLOW_METHODS,
    allow_headers=config.CORS_ALLOW_HEADERS,
)

# Add GZip compression
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Include routers
app.include_router(upload.router, prefix=config.API_PREFIX, tags=["Upload"])
app.include_router(optimize.router, prefix=config.API_PREFIX, tags=["Optimization"])
app.include_router(tour_plans.router, prefix=config.API_PREFIX, tags=["Tour Plans"])
app.include_router(staff.router, prefix=config.API_PREFIX, tags=["Staff"])
app.include_router(retailers.router, prefix=config.API_PREFIX, tags=["Retailers"])
app.include_router(export.router, prefix=config.API_PREFIX, tags=["Export"])


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Tour Plan Optimization API",
        "version": config.API_VERSION,
        "docs": "/docs",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}


@app.get("/refresh")
async def refresh_data(data_store=Depends(get_data_store)):
    """Manually refresh data from SQLite database."""
    data_store.load_from_sqlite()
    return {
        "success": True,
        "message": "Data refreshed from SQLite",
        "retailers_count": len(data_store.retailers),
        "staff_count": len(data_store.staff),
    }

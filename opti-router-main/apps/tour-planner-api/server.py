#!/usr/bin/env python3
"""Uvicorn server entry point for FastAPI application."""

import uvicorn

if __name__ == "__main__":
    uvicorn.run("api.app:app", host="0.0.0.0", port=8000, reload=True, log_level="info")

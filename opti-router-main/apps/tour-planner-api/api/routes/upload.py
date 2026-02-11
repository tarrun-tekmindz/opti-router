"""File upload endpoints."""

import logging
from pathlib import Path
from tempfile import NamedTemporaryFile

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from api.dependencies import DataStore, get_data_store
from src.data_loader import DataLoader
from src.models import UploadResponse

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/upload/retailers", response_model=UploadResponse)
async def upload_retailers(
    file: UploadFile = File(...), data_store: DataStore = Depends(get_data_store)
):
    """Upload retailers CSV file.

    Expected columns:
    - retailer_id
    - name
    - latitude
    - longitude
    - class (A, B, or C)
    - city
    - state
    - current_staff_id (optional)
    """
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV")

    try:
        # Save uploaded file temporarily
        contents = await file.read()
        with NamedTemporaryFile(mode="wb", delete=False, suffix=".csv") as tmp:
            tmp.write(contents)
            tmp_path = Path(tmp.name)

        # Load and validate
        loader = DataLoader()
        valid_count, invalid_count, errors = loader.load_retailers(tmp_path)

        # Clean up temp file
        tmp_path.unlink()

        if valid_count == 0:
            return UploadResponse(
                success=False,
                message="No valid retailers found",
                total_records=valid_count + invalid_count,
                valid_records=valid_count,
                invalid_records=invalid_count,
                errors=errors[:10],  # Limit errors returned
            )

        # Store in data store and persist to DB
        data_store.retailers = loader.retailers
        data_store.uploaded_retailers_file = file.filename
        data_store.save_retailers_to_db(loader.retailers)

        logger.info(f"Uploaded {valid_count} retailers from {file.filename}")

        return UploadResponse(
            success=True,
            message=f"Successfully uploaded {valid_count} retailers",
            total_records=valid_count + invalid_count,
            valid_records=valid_count,
            invalid_records=invalid_count,
            errors=errors[:5] if errors else [],
        )

    except Exception as e:
        logger.exception("Error uploading retailers")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/upload/staff", response_model=UploadResponse)
async def upload_staff(
    file: UploadFile = File(...), data_store: DataStore = Depends(get_data_store)
):
    """Upload staff CSV file.

    Expected columns:
    - staff_id
    - name
    - base_latitude
    - base_longitude
    - city
    - state
    """
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV")

    try:
        # Save uploaded file temporarily
        contents = await file.read()
        with NamedTemporaryFile(mode="wb", delete=False, suffix=".csv") as tmp:
            tmp.write(contents)
            tmp_path = Path(tmp.name)

        # Load and validate
        loader = DataLoader()
        valid_count, invalid_count, errors = loader.load_staff(tmp_path)

        # Clean up temp file
        tmp_path.unlink()

        if valid_count == 0:
            return UploadResponse(
                success=False,
                message="No valid staff found",
                total_records=valid_count + invalid_count,
                valid_records=valid_count,
                invalid_records=invalid_count,
                errors=errors[:10],
            )

        # Store in data store and persist to DB
        data_store.staff = loader.staff
        data_store.uploaded_staff_file = file.filename
        data_store.save_staff_to_db(loader.staff)

        logger.info(f"Uploaded {valid_count} staff from {file.filename}")

        return UploadResponse(
            success=True,
            message=f"Successfully uploaded {valid_count} staff members",
            total_records=valid_count + invalid_count,
            valid_records=valid_count,
            invalid_records=invalid_count,
            errors=errors[:5] if errors else [],
        )

    except Exception as e:
        logger.exception("Error uploading staff")
        raise HTTPException(status_code=500, detail=str(e))

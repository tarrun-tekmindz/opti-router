"""API dependencies and shared resources."""

import glob
import logging
import sqlite3
from pathlib import Path
from typing import Optional

import config
from src.models import RetailerBase, StaffBase

logger = logging.getLogger(__name__)


# In-memory storage for uploaded data and optimization results
class DataStore:
    """Shared data storage for API."""

    def __init__(self):
        self.retailers: list[RetailerBase] = []
        self.staff: list[StaffBase] = []
        self.uploaded_retailers_file: Optional[str] = None
        self.uploaded_staff_file: Optional[str] = None
        self.optimization_results: dict[str, dict] = {}
        self.db_path: Optional[str] = None
        
        # Try to load data from SQLite on startup
        self.load_from_sqlite()

    def _get_db_conn(self):
        """Find and open the SQLite database."""
        if self.db_path and Path(self.db_path).exists():
            conn = sqlite3.connect(str(self.db_path))
            conn.row_factory = sqlite3.Row
            return conn

        base_path = Path(__file__).parent.parent / config.IMPORT_DB_PATH
        sqlite_files = glob.glob(str(base_path / "*.sqlite"))
        
        for f in sqlite_files:
            try:
                conn = sqlite3.connect(f)
                cursor = conn.cursor()
                cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='retailers'")
                if cursor.fetchone():
                    self.db_path = f
                    conn.row_factory = sqlite3.Row
                    return conn
                conn.close()
            except Exception:
                continue
        return None

    def load_from_sqlite(self):
        """Try to load retailers and staff from the local SQLite/D1 database."""
        try:
            conn = self._get_db_conn()
            if not conn:
                logger.warning("No SQLite database found with 'retailers' table")
                return

            logger.info(f"Loading data from SQLite: {self.db_path}")
            cursor = conn.cursor()

            # Load Retailers
            cursor.execute("SELECT * FROM retailers")
            rows = cursor.fetchall()
            self.retailers = []
            for row in rows:
                try:
                    prio = str(row["priority"]).strip().upper() if "priority" in row.keys() else "B"
                    if prio not in ["A", "B", "C"]:
                        prio = "B"
                        
                    address = str(row["address"]) if "address" in row.keys() else "Unknown"
                    city = "Unknown"
                    state = "Unknown"
                    if "," in address:
                        parts = [p.strip() for p in address.split(",")]
                        if len(parts) >= 2:
                            city = parts[-2]
                            state = parts[-1]
                        elif len(parts) == 1:
                            city = parts[0]
                    else:
                        city = address

                    retailer = RetailerBase(
                        retailer_id=str(row["id"]),
                        name=str(row["name"]),
                        latitude=float(row["lat"]),
                        longitude=float(row["lng"]),
                        retailer_class=prio,
                        city=city,
                        state=state,
                        current_staff_id=None
                    )
                    self.retailers.append(retailer)
                except Exception as e:
                    logger.error(f"Error mapping retailer row {row['id']}: {e}")

            # Load Staff
            cursor.execute("SELECT * FROM staff")
            rows = cursor.fetchall()
            self.staff = []
            for row in rows:
                try:
                    staff_member = StaffBase(
                        staff_id=str(row["id"]),
                        name=str(row["name"]),
                        base_latitude=19.0760,
                        base_longitude=72.8777,
                        city=str(row["region"]) if "region" in row.keys() else "Unknown",
                        state="Maharashtra"
                    )
                    self.staff.append(staff_member)
                except Exception as e:
                    logger.error(f"Error mapping staff row {row['id']}: {e}")

            conn.close()
            logger.info(f"Successfully loaded {len(self.retailers)} retailers and {len(self.staff)} staff from SQLite")
            
        except Exception as e:
            logger.error(f"Failed to load data from SQLite: {e}")

    def save_retailers_to_db(self, retailers: list[RetailerBase]):
        """Save list of retailers to the SQLite database."""
        conn = self._get_db_conn()
        if not conn:
            logger.warning("No SQLite database found to save retailers")
            return
        
        try:
            cursor = conn.cursor()
            for r in retailers:
                address = f"{r.city}, {r.state}"
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO retailers (id, name, address, priority, lat, lng)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (r.retailer_id, r.name, address, r.retailer_class, r.latitude, r.longitude)
                )
            conn.commit()
            conn.close()
            logger.info(f"Saved {len(retailers)} retailers to SQLite")
        except Exception as e:
            logger.error(f"Failed to save retailers to SQLite: {e}")

    def save_staff_to_db(self, staff: list[StaffBase]):
        """Save list of staff to the SQLite database."""
        conn = self._get_db_conn()
        if not conn:
            logger.warning("No SQLite database found to save staff")
            return
            
        try:
            cursor = conn.cursor()
            for s in staff:
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO staff (id, name, email, region, role)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (s.staff_id, s.name, f"{s.staff_id}@example.com", s.city, "Sales")
                )
            conn.commit()
            conn.close()
            logger.info(f"Saved {len(staff)} staff to SQLite")
        except Exception as e:
            logger.error(f"Failed to save staff to SQLite: {e}")


# Global data store instance
data_store = DataStore()


# Dependency to get data store
def get_data_store():
    """Get the global data store instance."""
    return data_store

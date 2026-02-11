#!/usr/bin/env python3
"""Generate realistic sample data for Tour Plan Optimization system.

This script generates:
- 500 retailers across 6 Indian cities with realistic clustering
- 20 field staff distributed across the same cities
- Realistic latitude/longitude coordinates with market-area clustering
"""

import csv
import math
import random
from pathlib import Path
from typing import Optional

import config


def generate_cluster_centers(
    city_lat: float, city_lng: float, num_clusters: int, spread_km: float = 2.0
) -> list[tuple[float, float]]:
    """Generate cluster centers around a city center.

    Args:
        city_lat: City center latitude
        city_lng: City center longitude
        num_clusters: Number of cluster centers to generate
        spread_km: Maximum distance from city center in km

    Returns:
        List of (latitude, longitude) tuples
    """
    clusters = []
    for _ in range(num_clusters):
        # Random angle and distance from city center
        angle = random.uniform(0, 2 * math.pi)
        distance_km = random.uniform(0, spread_km)

        # Convert to lat/lng offset (approximate)
        # 1 degree latitude ≈ 111 km
        # 1 degree longitude ≈ 111 km * cos(latitude)
        lat_offset = (distance_km / 111.0) * math.cos(angle)
        lng_offset = (distance_km / (111.0 * math.cos(math.radians(city_lat)))) * math.sin(angle)

        cluster_lat = city_lat + lat_offset
        cluster_lng = city_lng + lng_offset
        clusters.append((cluster_lat, cluster_lng))

    return clusters


def generate_retailers_for_city(
    city_name: str,
    state: str,
    city_lat: float,
    city_lng: float,
    num_retailers: int,
    num_clusters: int,
    start_id: int,
) -> list[dict]:
    """Generate retailers for a single city with realistic clustering.

    Args:
        city_name: Name of the city
        state: State name
        city_lat: City center latitude
        city_lng: City center longitude
        num_retailers: Number of retailers to generate
        num_clusters: Number of market area clusters
        start_id: Starting retailer ID

    Returns:
        List of retailer dictionaries
    """
    # Generate cluster centers (market areas)
    cluster_centers = generate_cluster_centers(city_lat, city_lng, num_clusters, spread_km=5.0)

    # Famous market names for each city
    market_names = {
        "Mumbai": [
            "Colaba",
            "Bandra",
            "Andheri",
            "Dadar",
            "Malad",
            "Borivali",
            "Kandivali",
            "Goregaon",
            "Jogeshwari",
            "Vile Parle",
        ],
        "Delhi": [
            "Chandni Chowk",
            "Connaught Place",
            "Karol Bagh",
            "Lajpat Nagar",
            "Saket",
            "Dwarka",
            "Rohini",
            "Pitampura",
            "Janakpuri",
            "Vasant Kunj",
        ],
        "Bangalore": [
            "Koramangala",
            "Indiranagar",
            "Whitefield",
            "Jayanagar",
            "Malleshwaram",
            "Rajajinagar",
            "BTM Layout",
            "HSR Layout",
            "Electronic City",
            "Banashankari",
        ],
        "Chennai": [
            "T Nagar",
            "Anna Nagar",
            "Adyar",
            "Mylapore",
            "Velachery",
            "Porur",
            "Ambattur",
            "Chromepet",
            "Tambaram",
            "Guindy",
        ],
        "Hyderabad": [
            "Banjara Hills",
            "Jubilee Hills",
            "Gachibowli",
            "Hitech City",
            "Secunderabad",
            "Kukatpally",
            "Madhapur",
            "Ameerpet",
            "Dilsukhnagar",
            "LB Nagar",
        ],
        "Kolkata": [
            "Park Street",
            "Salt Lake",
            "Howrah",
            "Ballygunge",
            "Jadavpur",
            "Garia",
            "Behala",
            "Dumdum",
            "Barrackpore",
            "Barasat",
        ],
    }

    retailers = []
    markets = market_names.get(city_name, [f"Area {i}" for i in range(10)])

    for i in range(num_retailers):
        retailer_id = f"RET{start_id + i:05d}"

        # Pick a random cluster center
        cluster = random.choice(cluster_centers)
        cluster_lat, cluster_lng = cluster

        # Add Gaussian noise around cluster center
        lat_noise = random.gauss(0, config.CLUSTER_SPREAD_KM / 111.0)
        lng_noise = random.gauss(
            0, config.CLUSTER_SPREAD_KM / (111.0 * math.cos(math.radians(cluster_lat)))
        )

        lat = cluster_lat + lat_noise
        lng = cluster_lng + lng_noise

        # Assign retailer class based on distribution
        rand = random.random()
        if rand < config.RETAILER_CLASS_DISTRIBUTION["A"]:
            retailer_class = "A"
        elif (
            rand < config.RETAILER_CLASS_DISTRIBUTION["A"] + config.RETAILER_CLASS_DISTRIBUTION["B"]
        ):
            retailer_class = "B"
        else:
            retailer_class = "C"

        # Generate name
        market = random.choice(markets)
        retailer_name = f"{market} Store {random.randint(1, 999)}"

        retailers.append(
            {
                "retailer_id": retailer_id,
                "name": retailer_name,
                "latitude": round(lat, 6),
                "longitude": round(lng, 6),
                "class": retailer_class,
                "city": city_name,
                "state": state,
                "current_staff_id": "",  # Empty for new assignments
            }
        )

    return retailers


def generate_staff_for_city(
    city_name: str,
    state: str,
    city_lat: float,
    city_lng: float,
    num_staff: int,
    start_id: int,
) -> list[dict]:
    """Generate staff members for a city.

    Args:
        city_name: Name of the city
        state: State name
        city_lat: City center latitude
        city_lng: City center longitude
        num_staff: Number of staff to generate
        start_id: Starting staff ID

    Returns:
        List of staff dictionaries
    """
    staff = []
    first_names = [
        "Rajesh",
        "Suresh",
        "Amit",
        "Vijay",
        "Sanjay",
        "Ramesh",
        "Mahesh",
        "Naresh",
        "Dinesh",
        "Ganesh",
        "Priya",
        "Sunita",
        "Anita",
        "Sarita",
        "Geeta",
        "Seeta",
        "Rekha",
        "Neha",
        "Pooja",
        "Kavita",
    ]
    last_names = [
        "Kumar",
        "Singh",
        "Sharma",
        "Patel",
        "Gupta",
        "Verma",
        "Reddy",
        "Rao",
        "Nair",
        "Menon",
        "Joshi",
        "Shah",
        "Mehta",
        "Desai",
        "Iyer",
        "Pillai",
        "Das",
        "Banerjee",
        "Mukherjee",
        "Chatterjee",
    ]

    for i in range(num_staff):
        staff_id = f"STF{start_id + i:03d}"
        name = f"{random.choice(first_names)} {random.choice(last_names)}"

        # Staff base location near city center with small random offset
        lat_offset = random.gauss(0, 0.5 / 111.0)
        lng_offset = random.gauss(0, 0.5 / (111.0 * math.cos(math.radians(city_lat))))

        staff.append(
            {
                "staff_id": staff_id,
                "name": name,
                "base_latitude": round(city_lat + lat_offset, 6),
                "base_longitude": round(city_lng + lng_offset, 6),
                "city": city_name,
                "state": state,
            }
        )

    return staff


def generate_sample_data(output_dir: Optional[Path] = None):
    """Generate complete sample dataset.

    Args:
        output_dir: Directory to save CSV files (default: data/)
    """
    if output_dir is None:
        output_dir = Path(__file__).parent / "data"

    output_dir.mkdir(exist_ok=True)

    print("Generating sample retailers...")
    all_retailers = []
    retailer_id_counter = 1

    # Calculate retailers per city
    num_cities = len(config.INDIAN_CITIES)
    base_retailers_per_city = config.NUM_RETAILERS // num_cities
    remainder = config.NUM_RETAILERS % num_cities

    for i, (city, state, lat, lng) in enumerate(config.INDIAN_CITIES):
        # Distribute remainder among first few cities
        num_retailers = base_retailers_per_city + (1 if i < remainder else 0)
        num_clusters = random.randint(config.CLUSTERS_PER_CITY_MIN, config.CLUSTERS_PER_CITY_MAX)

        city_retailers = generate_retailers_for_city(
            city, state, lat, lng, num_retailers, num_clusters, retailer_id_counter
        )
        all_retailers.extend(city_retailers)
        retailer_id_counter += num_retailers

    # Shuffle retailers
    random.shuffle(all_retailers)

    # Write retailers CSV
    retailers_file = output_dir / "sample_retailers.csv"
    with open(retailers_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "retailer_id",
                "name",
                "latitude",
                "longitude",
                "class",
                "city",
                "state",
                "current_staff_id",
            ],
        )
        writer.writeheader()
        writer.writerows(all_retailers)

    print(f"Generated {len(all_retailers)} retailers → {retailers_file}")

    # Print class distribution
    class_counts = {"A": 0, "B": 0, "C": 0}
    for r in all_retailers:
        class_counts[r["class"]] += 1
    print(
        f"  Class distribution: A={class_counts['A']}, B={class_counts['B']}, C={class_counts['C']}"
    )

    print("\nGenerating sample staff...")
    all_staff = []
    staff_id_counter = 1

    # Calculate staff per city
    base_staff_per_city = config.NUM_STAFF // num_cities
    remainder_staff = config.NUM_STAFF % num_cities

    for i, (city, state, lat, lng) in enumerate(config.INDIAN_CITIES):
        # Distribute remainder among first few cities
        num_staff = base_staff_per_city + (1 if i < remainder_staff else 0)

        city_staff = generate_staff_for_city(city, state, lat, lng, num_staff, staff_id_counter)
        all_staff.extend(city_staff)
        staff_id_counter += num_staff

    # Write staff CSV
    staff_file = output_dir / "sample_staff.csv"
    with open(staff_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "staff_id",
                "name",
                "base_latitude",
                "base_longitude",
                "city",
                "state",
            ],
        )
        writer.writeheader()
        writer.writerows(all_staff)

    print(f"Generated {len(all_staff)} staff members → {staff_file}")

    # Print city-wise distribution
    city_counts = {}
    for s in all_staff:
        city_counts[s["city"]] = city_counts.get(s["city"], 0) + 1
    print(f"  Staff per city: {city_counts}")

    return retailers_file, staff_file


if __name__ == "__main__":
    random.seed(42)  # For reproducibility
    generate_sample_data()

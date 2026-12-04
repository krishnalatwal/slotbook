"""Seed a fictional demo business for local development.

Usage (with the backend venv active, from the backend/ directory):
    python seed.py

Creates "Smile Care Dental Clinic" (slug: smile-care-dental-clinic) with two
services, two staff members, Mon-Sat 09:00-18:00 hours, and no bookings.
The business is owned by a placeholder owner id — sign in with Supabase
Auth and use the setup page for a real business instead; this script is
only so the public booking page can be tried without signing up.

Safe to re-run: it does nothing if the demo business already exists.
"""
import os
from datetime import time

from dotenv import load_dotenv

load_dotenv()

from database import SessionLocal, engine, Base  # noqa: E402
import models  # noqa: E402,F401
from models import Business, Service, Staff, WorkingHours  # noqa: E402

DEMO_OWNER_ID = "00000000-0000-0000-0000-000000000000"


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    existing = db.query(Business).filter(Business.slug == "smile-care-dental-clinic").first()
    if existing:
        print("Demo business already exists — nothing to do.")
        return
    business = Business(
        owner_id=DEMO_OWNER_ID,
        name="Smile Care Dental Clinic",
        slug="smile-care-dental-clinic",
        business_type="clinic",
        address="12 MG Road, Bengaluru",
        phone="9876543210",
        buffer_min=10,
    )
    db.add(business)
    db.commit()
    db.refresh(business)
    db.add_all([
        Service(business_id=business.id, name="Dental Checkup", duration_min=30, price=500),
        Service(business_id=business.id, name="Teeth Cleaning", duration_min=45, price=1200),
        Service(business_id=business.id, name="Tooth Filling", duration_min=60, price=1500),
        Staff(business_id=business.id, name="Dr. Ananya Sharma"),
        Staff(business_id=business.id, name="Dr. Rohit Verma"),
    ])
    for weekday in range(7):
        if weekday < 6:
            db.add(WorkingHours(business_id=business.id, weekday=weekday,
                                open_time=time(9, 0), close_time=time(18, 0)))
        else:
            db.add(WorkingHours(business_id=business.id, weekday=weekday,
                                open_time=None, close_time=None))
    db.commit()
    print("Seeded demo business: Smile Care Dental Clinic")
    print("Public page: /b/smile-care-dental-clinic")


if __name__ == "__main__":
    main()

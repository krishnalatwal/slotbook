"""Owner routes: business setup and the booking dashboard.

Every route here requires a Supabase Auth JWT (see auth.py). A business
belongs to exactly one owner (``businesses.owner_id`` is the Supabase user
id); an owner can have at most one business in v1, which keeps the
dashboard and the public link unambiguous.
"""
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import slots as slot_logic
from auth import get_current_user_id
from database import get_db
from models import Booking, Business, Service, Staff, WorkingHours, slugify
from schemas import (
    BookingOut,
    BookingStatusUpdate,
    BusinessCreate,
    BusinessPublicOut,
    BusinessUpdate,
    ServiceCreate,
    ServiceOut,
    ServiceUpdate,
    StaffCreate,
    StaffOut,
    WorkingHoursOut,
    WorkingHoursSet,
)

router = APIRouter()
IST = ZoneInfo("Asia/Kolkata")
UTC = ZoneInfo("UTC")


def _my_business(db: Session, owner_id: str) -> Business:
    business = db.query(Business).filter(Business.owner_id == owner_id).first()
    if business is None:
        raise HTTPException(
            status_code=404,
            detail="You have not created a business yet — set one up first",
        )
    return business


def _unique_slug(db: Session, name: str) -> str:
    base = slugify(name)
    slug = base
    n = 2
    while db.query(Business).filter(Business.slug == slug).first() is not None:
        slug = f"{base}-{n}"
        n += 1
    return slug


def _booking_out(db: Session, booking: Booking) -> BookingOut:
    service = db.query(Service).filter(Service.id == booking.service_id).first()
    staff = (db.query(Staff).filter(Staff.id == booking.staff_id).first()
             if booking.staff_id else None)
    business = db.query(Business).filter(Business.id == booking.business_id).first()
    return BookingOut(
        id=booking.id,
        reference=booking.reference,
        business_id=booking.business_id,
        business_name=business.name if business else "",
        business_slug=business.slug if business else "",
        service_id=booking.service_id,
        service_name=service.name if service else "",
        staff_id=booking.staff_id,
        staff_name=staff.name if staff else None,
        customer_name=booking.customer_name,
        customer_phone=booking.customer_phone,
        start_time=booking.start_time,
        end_time=booking.end_time,
        status=booking.status,
    )


# ---------- business ----------

@router.get("/me", response_model=BusinessPublicOut | None)
def my_business(db: Session = Depends(get_db),
                owner_id: str = Depends(get_current_user_id)):
    business = db.query(Business).filter(Business.owner_id == owner_id).first()
    return business


@router.post("/businesses", response_model=BusinessPublicOut, status_code=201)
def create_business(payload: BusinessCreate, db: Session = Depends(get_db),
                    owner_id: str = Depends(get_current_user_id)):
    existing = db.query(Business).filter(Business.owner_id == owner_id).first()
    if existing is not None:
        raise HTTPException(
            status_code=400,
            detail="You already have a business — v1 allows one per account",
        )
    business = Business(
        owner_id=owner_id,
        name=payload.name.strip(),
        slug=_unique_slug(db, payload.name),
        business_type=payload.business_type,
        address=payload.address.strip(),
        phone=payload.phone.strip(),
        buffer_min=payload.buffer_min,
    )
    db.add(business)
    db.commit()
    db.refresh(business)
    # Default working hours: Mon–Sat 09:00–18:00, Sunday closed. The owner
    # can change every day from the setup page.
    for weekday in range(7):
        if weekday < 6:
            db.add(WorkingHours(business_id=business.id, weekday=weekday,
                                open_time=time(9, 0), close_time=time(18, 0)))
        else:
            db.add(WorkingHours(business_id=business.id, weekday=weekday,
                                open_time=None, close_time=None))
    db.commit()
    db.refresh(business)
    return business


@router.put("/businesses/me", response_model=BusinessPublicOut)
def update_business(payload: BusinessUpdate, db: Session = Depends(get_db),
                    owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    if payload.name is not None:
        business.name = payload.name.strip()
    if payload.business_type is not None:
        business.business_type = payload.business_type
    if payload.address is not None:
        business.address = payload.address.strip()
    if payload.phone is not None:
        business.phone = payload.phone.strip()
    if payload.buffer_min is not None:
        business.buffer_min = payload.buffer_min
    db.commit()
    db.refresh(business)
    return business


# ---------- services ----------

@router.post("/services", response_model=ServiceOut, status_code=201)
def create_service(payload: ServiceCreate, db: Session = Depends(get_db),
                   owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    service = Service(business_id=business.id, name=payload.name.strip(),
                      duration_min=payload.duration_min, price=payload.price)
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.put("/services/{service_id}", response_model=ServiceOut)
def update_service(service_id: int, payload: ServiceUpdate,
                   db: Session = Depends(get_db),
                   owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    service = next((s for s in business.services if s.id == service_id), None)
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    if payload.name is not None:
        service.name = payload.name.strip()
    if payload.duration_min is not None:
        service.duration_min = payload.duration_min
    if payload.price is not None:
        service.price = payload.price
    if payload.active is not None:
        service.active = payload.active
    db.commit()
    db.refresh(service)
    return service


@router.delete("/services/{service_id}", status_code=204)
def delete_service(service_id: int, db: Session = Depends(get_db),
                   owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    service = next((s for s in business.services if s.id == service_id), None)
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    future = (db.query(Booking)
              .filter(Booking.service_id == service_id,
                      Booking.status.in_(slot_logic.BLOCKING_STATUSES),
                      Booking.start_time >= datetime.now(UTC))
              .first())
    if future is not None:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a service with upcoming bookings — cancel them first",
        )
    db.delete(service)
    db.commit()
    return None


# ---------- staff ----------

@router.post("/staff", response_model=StaffOut, status_code=201)
def create_staff(payload: StaffCreate, db: Session = Depends(get_db),
                 owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    member = Staff(business_id=business.id, name=payload.name.strip())
    db.add(member)
    db.commit()
    db.refresh(member)
    return member


@router.delete("/staff/{staff_id}", status_code=204)
def delete_staff(staff_id: int, db: Session = Depends(get_db),
                 owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    member = next((m for m in business.staff if m.id == staff_id), None)
    if member is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    future = (db.query(Booking)
              .filter(Booking.staff_id == staff_id,
                      Booking.status.in_(slot_logic.BLOCKING_STATUSES),
                      Booking.start_time >= datetime.now(UTC))
              .first())
    if future is not None:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a staff member with upcoming bookings",
        )
    db.delete(member)
    db.commit()
    return None


# ---------- working hours ----------

@router.put("/working-hours", response_model=WorkingHoursOut)
def set_working_hours(payload: WorkingHoursSet, db: Session = Depends(get_db),
                      owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    row = next((h for h in business.working_hours if h.weekday == payload.weekday), None)
    if row is None:
        row = WorkingHours(business_id=business.id, weekday=payload.weekday)
        db.add(row)
    row.open_time = payload.open_time
    row.close_time = payload.close_time
    db.commit()
    db.refresh(row)
    return row


# ---------- dashboard ----------

@router.get("/bookings", response_model=list[BookingOut])
def list_bookings(
    on: date | None = None,
    days: int = Query(default=7, ge=1, le=30),
    status: str | None = None,
    db: Session = Depends(get_db),
    owner_id: str = Depends(get_current_user_id),
):
    business = _my_business(db, owner_id)
    if on is None:
        on = datetime.now(IST).date()
    start_utc, _ = slot_logic.day_window_utc(on)
    _, end_utc = slot_logic.day_window_utc(on + timedelta(days=days - 1))
    q = (db.query(Booking)
         .filter(Booking.business_id == business.id,
                 Booking.start_time >= start_utc,
                 Booking.start_time < end_utc)
         .order_by(Booking.start_time))
    if status:
        q = q.filter(Booking.status == status)
    return [_booking_out(db, b) for b in q.all()]


@router.patch("/bookings/{booking_id}", response_model=BookingOut)
def update_booking_status(booking_id: int, payload: BookingStatusUpdate,
                          db: Session = Depends(get_db),
                          owner_id: str = Depends(get_current_user_id)):
    business = _my_business(db, owner_id)
    booking = next((b for b in business.bookings if b.id == booking_id), None)
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.status in ("cancelled", "completed") and payload.status != booking.status:
        raise HTTPException(
            status_code=400,
            detail=f"A {booking.status} booking cannot be changed",
        )
    if payload.status == "completed" and booking.start_time > datetime.now(UTC):
        raise HTTPException(
            status_code=400,
            detail="A booking cannot be completed before it starts",
        )
    booking.status = payload.status
    db.commit()
    db.refresh(booking)
    return _booking_out(db, booking)

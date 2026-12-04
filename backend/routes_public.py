"""Public routes: business pages, availability, and customer bookings.

No login is needed for any of these — customers book with just a name and
phone number, and manage a booking with its reference code.

Concurrency: creating a booking runs inside one transaction that first
locks the business row (``SELECT ... FOR UPDATE`` on Postgres; SQLite
serialises writes anyway). Inside the lock we re-check the slot against
every blocking booking, so two simultaneous requests for the same slot
cannot both succeed — the loser gets a 409 and the client shows
"slot just taken". The unique index on (business, staff, start_time) is a
second line of defence; IntegrityError is also mapped to 409.
"""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import slots as slot_logic
from database import engine, get_db
from models import Booking, Business, Service, Staff, new_reference
from schemas import (
    AvailabilityDay,
    BookingCreate,
    BookingLookup,
    BookingOut,
    BookingReschedule,
    BusinessPublicOut,
)

router = APIRouter()

IST = ZoneInfo("Asia/Kolkata")
UTC = ZoneInfo("UTC")


# ---------- helpers ----------

def _digits(phone: str) -> str:
    return "".join(c for c in phone if c.isdigit())


def _phone_matches(stored: str, supplied: str) -> bool:
    """Compare phone numbers by their last 10 digits (tolerates +91 / 0 prefixes)."""
    a, b = _digits(stored), _digits(supplied)
    return len(a) >= 10 and len(b) >= 10 and a[-10:] == b[-10:]


def _get_business_or_404(db: Session, slug: str) -> Business:
    business = db.query(Business).filter(Business.slug == slug).first()
    if business is None:
        raise HTTPException(status_code=404, detail="Business not found")
    return business


def _lock_business(db: Session, business_id: int) -> Business:
    """Load the business row, locking it on Postgres so concurrent booking
    attempts for the same business serialise. SQLite ignores FOR UPDATE."""
    q = db.query(Business).filter(Business.id == business_id)
    if engine.dialect.name == "postgresql":
        q = q.with_for_update()
    business = q.first()
    if business is None:
        raise HTTPException(status_code=404, detail="Business not found")
    return business


def _day_bookings(db: Session, business_id: int, day: date, staff_id=None):
    """Blocking (pending/confirmed) bookings overlapping one IST day."""
    start_utc, end_utc = slot_logic.day_window_utc(day)
    q = db.query(Booking).filter(
        Booking.business_id == business_id,
        Booking.status.in_(slot_logic.BLOCKING_STATUSES),
        Booking.start_time < end_utc,
        Booking.end_time > start_utc,
    )
    if staff_id is not None:
        q = q.filter(Booking.staff_id == staff_id)
    return q.all()


def _free_staff_for(db: Session, business: Business, start_utc, end_utc):
    """First staff member free for [start, end+buffer], or None.

    Returns (staff_id or None, ok). When the business has no staff at all,
    the shared calendar applies and staff_id stays None.
    """
    staff_list = business.staff
    if not staff_list:
        intervals = [(b.start_time, b.end_time) for b in
                     _day_bookings(db, business.id, start_utc.astimezone(IST).date())]
        blocked = slot_logic.overlaps(
            start_utc, end_utc + timedelta(minutes=business.buffer_min),
            [(s, e + timedelta(minutes=business.buffer_min)) for s, e in intervals])
        return None, not blocked
    for member in staff_list:
        intervals = [(b.start_time, b.end_time) for b in
                     _day_bookings(db, business.id,
                                   start_utc.astimezone(IST).date(),
                                   staff_id=member.id)]
        blocked = slot_logic.overlaps(
            start_utc, end_utc + timedelta(minutes=business.buffer_min),
            [(s, e + timedelta(minutes=business.buffer_min)) for s, e in intervals])
        if not blocked:
            return member.id, True
    return None, False


def _slots_for_day(db: Session, business: Business, service: Service,
                   day: date, staff_id=None):
    """Free slot start times (UTC) for one day, or [] if the business is closed."""
    hours = next((h for h in business.working_hours if h.weekday == day.weekday()), None)
    if hours is None or hours.open_time is None or hours.close_time is None:
        return []
    now_utc = datetime.now(UTC)
    if staff_id is not None:
        intervals = [(b.start_time, b.end_time) for b in
                     _day_bookings(db, business.id, day, staff_id=staff_id)]
        return slot_logic.generate_slots(
            day, hours.open_time, hours.close_time,
            service.duration_min, business.buffer_min, intervals, now_utc)
    staff_list = business.staff
    if not staff_list:
        intervals = [(b.start_time, b.end_time) for b in _day_bookings(db, business.id, day)]
        return slot_logic.generate_slots(
            day, hours.open_time, hours.close_time,
            service.duration_min, business.buffer_min, intervals, now_utc)
    # "Any staff": a slot is free when at least one staff member is free.
    all_slots = set()
    for member in staff_list:
        intervals = [(b.start_time, b.end_time) for b in
                     _day_bookings(db, business.id, day, staff_id=member.id)]
        all_slots.update(slot_logic.generate_slots(
            day, hours.open_time, hours.close_time,
            service.duration_min, business.buffer_min, intervals, now_utc))
    return sorted(all_slots)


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


# ---------- public business page ----------

@router.get("/businesses/{slug}", response_model=BusinessPublicOut)
def get_business(slug: str, db: Session = Depends(get_db)):
    business = _get_business_or_404(db, slug)
    return business


@router.get("/businesses/{slug}/availability", response_model=list[AvailabilityDay])
def get_availability(
    slug: str,
    service_id: int,
    days: int = Query(default=14, ge=1, le=30),
    staff_id: int | None = None,
    db: Session = Depends(get_db),
):
    business = _get_business_or_404(db, slug)
    service = next((s for s in business.services if s.id == service_id and s.active), None)
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    if staff_id is not None and not any(m.id == staff_id for m in business.staff):
        raise HTTPException(status_code=404, detail="Staff member not found")
    today = datetime.now(IST).date()
    out = []
    for i in range(days):
        day = today + timedelta(days=i)
        slots = _slots_for_day(db, business, service, day, staff_id=staff_id)
        out.append(AvailabilityDay(date=day.isoformat(), slots=slots))
    return out


# ---------- customer bookings ----------

@router.post("/bookings", response_model=BookingOut, status_code=201)
def create_booking(payload: BookingCreate, db: Session = Depends(get_db)):
    business = db.query(Business).filter(Business.slug == payload.business_slug).first()
    if business is None:
        raise HTTPException(status_code=404, detail="Business not found")
    service = next((s for s in business.services
                    if s.id == payload.service_id and s.active), None)
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    if payload.staff_id is not None and not any(
            m.id == payload.staff_id for m in business.staff):
        raise HTTPException(status_code=404, detail="Staff member not found")

    start_utc = payload.start_time.astimezone(UTC)
    end_utc = start_utc + timedelta(minutes=service.duration_min)
    if end_utc <= datetime.now(UTC):
        raise HTTPException(status_code=400, detail="Cannot book a slot in the past")

    # Lock the business row so concurrent bookings for it serialise.
    _lock_business(db, business.id)
    day = start_utc.astimezone(IST).date()
    free = _slots_for_day(db, business, service, day, staff_id=payload.staff_id)
    if start_utc not in free:
        raise HTTPException(
            status_code=409,
            detail="That slot was just taken or is no longer available — please pick another",
        )

    staff_id = payload.staff_id
    if staff_id is None and business.staff:
        staff_id, ok = _free_staff_for(db, business, start_utc, end_utc)
        if not ok:
            raise HTTPException(
                status_code=409,
                detail="That slot was just taken — please pick another",
            )

    booking = Booking(
        business_id=business.id,
        service_id=service.id,
        staff_id=staff_id,
        customer_name=payload.customer_name.strip(),
        customer_phone=payload.customer_phone.strip(),
        start_time=start_utc,
        end_time=end_utc,
        status="pending",
        reference=new_reference(),
    )
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="That slot was just taken — please pick another",
        )
    db.refresh(booking)
    return _booking_out(db, booking)


@router.get("/bookings/lookup", response_model=BookingOut)
def lookup_booking(reference: str, phone: str, db: Session = Depends(get_db)):
    booking = (db.query(Booking)
               .filter(Booking.reference == reference.strip().upper()).first())
    if booking is None or not _phone_matches(booking.customer_phone, phone):
        raise HTTPException(status_code=404,
                            detail="No booking matches that reference and phone number")
    return _booking_out(db, booking)


@router.post("/bookings/{reference}/cancel", response_model=BookingOut)
def cancel_booking(reference: str, payload: BookingLookup,
                   db: Session = Depends(get_db)):
    booking = (db.query(Booking)
               .filter(Booking.reference == reference.strip().upper()).first())
    if booking is None or not _phone_matches(booking.customer_phone, payload.phone):
        raise HTTPException(status_code=404,
                            detail="No booking matches that reference and phone number")
    if booking.status == "cancelled":
        raise HTTPException(status_code=400, detail="This booking is already cancelled")
    if booking.status == "completed":
        raise HTTPException(status_code=400, detail="A completed booking cannot be cancelled")
    if booking.start_time <= datetime.now(UTC):
        raise HTTPException(status_code=400,
                            detail="This booking has already started and cannot be cancelled")
    booking.status = "cancelled"
    db.commit()
    db.refresh(booking)
    return _booking_out(db, booking)


@router.post("/bookings/{reference}/reschedule", response_model=BookingOut)
def reschedule_booking(reference: str, payload: BookingReschedule,
                       db: Session = Depends(get_db)):
    booking = (db.query(Booking)
               .filter(Booking.reference == reference.strip().upper()).first())
    if booking is None or not _phone_matches(booking.customer_phone, payload.phone):
        raise HTTPException(status_code=404,
                            detail="No booking matches that reference and phone number")
    if booking.status in ("cancelled", "completed"):
        raise HTTPException(
            status_code=400,
            detail=f"A {booking.status} booking cannot be rescheduled",
        )
    business = _lock_business(db, booking.business_id)
    service = db.query(Service).filter(Service.id == booking.service_id).first()
    new_start = payload.start_time.astimezone(UTC)
    new_end = new_start + timedelta(minutes=service.duration_min)
    if new_end <= datetime.now(UTC):
        raise HTTPException(status_code=400, detail="Cannot move a booking into the past")
    if new_start == booking.start_time:
        return _booking_out(db, booking)

    day = new_start.astimezone(IST).date()
    # The booking itself must not block its own new slot.
    blocked = [
        (b.start_time, b.end_time)
        for b in _day_bookings(db, business.id, day, staff_id=booking.staff_id)
        if b.id != booking.id
    ]
    hours = next((h for h in business.working_hours if h.weekday == day.weekday()), None)
    if hours is None or hours.open_time is None or hours.close_time is None:
        raise HTTPException(status_code=400, detail="The business is closed that day")
    free = slot_logic.generate_slots(
        day, hours.open_time, hours.close_time,
        service.duration_min, business.buffer_min, blocked, datetime.now(UTC))
    if new_start not in free:
        raise HTTPException(
            status_code=409,
            detail="That slot is no longer available — please pick another",
        )
    booking.start_time = new_start
    booking.end_time = new_end
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="That slot was just taken — please pick another",
        )
    db.refresh(booking)
    return _booking_out(db, booking)

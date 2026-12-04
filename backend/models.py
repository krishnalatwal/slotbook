"""SQLAlchemy models for SlotBook.

Auth lives in Supabase: there is no local users table. A business owner's
identity is the Supabase Auth user id (a UUID string) stored in
``businesses.owner_id``. Customers never have accounts, so bookings carry
only a name and phone number plus a human-readable reference.

All booking times are stored as timezone-aware UTC datetimes. Working hours
are wall-clock times in the business timezone (v1 assumes Asia/Kolkata for
everyone; see slots.py).
"""
import re
import secrets

from sqlalchemy import (
    Boolean,
    Column,
    ForeignKey,
    Index,
    Integer,
    String,
    Time,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import relationship

from database import Base, UTCDateTime

# Reference codes use an unambiguous alphabet (no 0/O, 1/I/L) so a customer
# can read one out over the phone without mistakes.
_REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def new_reference() -> str:
    return "SB-" + "".join(secrets.choice(_REFERENCE_ALPHABET) for _ in range(6))


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    return slug or "business"


class Business(Base):
    __tablename__ = "businesses"

    id = Column(Integer, primary_key=True)
    owner_id = Column(String, nullable=False, index=True)  # Supabase Auth user id
    name = Column(String, nullable=False)
    slug = Column(String, nullable=False, unique=True, index=True)
    business_type = Column(String, nullable=False, default="clinic")  # clinic | salon
    address = Column(String, default="")
    phone = Column(String, default="")
    buffer_min = Column(Integer, nullable=False, default=0)  # gap between appointments
    created_at = Column(UTCDateTime(), server_default=func.now())

    services = relationship("Service", back_populates="business",
                            cascade="all, delete-orphan")
    staff = relationship("Staff", back_populates="business",
                         cascade="all, delete-orphan")
    working_hours = relationship("WorkingHours", back_populates="business",
                                 cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="business",
                            cascade="all, delete-orphan")


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"),
                         nullable=False, index=True)
    name = Column(String, nullable=False)
    duration_min = Column(Integer, nullable=False)  # 15 | 30 | 45 | 60
    price = Column(Integer, nullable=False, default=0)  # price in INR (whole rupees)
    active = Column(Boolean, nullable=False, default=True)
    created_at = Column(UTCDateTime(), server_default=func.now())

    business = relationship("Business", back_populates="services")
    bookings = relationship("Booking", back_populates="service")


class Staff(Base):
    __tablename__ = "staff"

    id = Column(Integer, primary_key=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"),
                         nullable=False, index=True)
    name = Column(String, nullable=False)
    created_at = Column(UTCDateTime(), server_default=func.now())

    business = relationship("Business", back_populates="staff")
    bookings = relationship("Booking", back_populates="staff_member")


class WorkingHours(Base):
    __tablename__ = "working_hours"

    id = Column(Integer, primary_key=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"),
                         nullable=False, index=True)
    weekday = Column(Integer, nullable=False)  # 0 = Monday ... 6 = Sunday
    open_time = Column(Time, nullable=True)    # null means closed that day
    close_time = Column(Time, nullable=True)

    business = relationship("Business", back_populates="working_hours")

    __table_args__ = (
        UniqueConstraint("business_id", "weekday", name="uq_working_hours_day"),
    )


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"),
                         nullable=False, index=True)
    service_id = Column(Integer, ForeignKey("services.id"), nullable=False)
    staff_id = Column(Integer, ForeignKey("staff.id"), nullable=True)
    customer_name = Column(String, nullable=False)
    customer_phone = Column(String, nullable=False)
    start_time = Column(UTCDateTime(), nullable=False)
    end_time = Column(UTCDateTime(), nullable=False)
    status = Column(String, nullable=False, default="pending")
    # pending -> confirmed -> completed, or pending/confirmed -> cancelled.
    # pending and confirmed both block the slot; cancelled frees it.
    reference = Column(String, nullable=False, unique=True, index=True)
    created_at = Column(UTCDateTime(), server_default=func.now())

    business = relationship("Business", back_populates="bookings")
    service = relationship("Service", back_populates="bookings")
    staff_member = relationship("Staff", back_populates="bookings")

    __table_args__ = (
        # Backstop for the staff-assigned case: the same person cannot be
        # booked twice at the same start time. The general overlap rule
        # (any duration, any staff incl. "any staff") is enforced in the
        # booking transaction in routes_public.py, because a plain unique
        # index cannot express overlapping time ranges. NULL staff_id rows
        # are distinct to Postgres, so this index alone is not sufficient.
        Index(
            "uq_booking_staff_start",
            "business_id", "staff_id", "start_time",
            unique=True,
            postgresql_where=text("status IN ('pending', 'confirmed')"),
            sqlite_where=text("status IN ('pending', 'confirmed')"),
        ),
    )

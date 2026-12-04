"""Pydantic request/response schemas for SlotBook."""
from datetime import datetime, time
from typing import Optional

from pydantic import BaseModel, Field, field_validator

ALLOWED_DURATIONS = (15, 30, 45, 60)
ALLOWED_TYPES = ("clinic", "salon")


# ---------- shared ----------

class ServiceOut(BaseModel):
    id: int
    name: str
    duration_min: int
    price: int
    active: bool

    model_config = {"from_attributes": True}


class StaffOut(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}


class WorkingHoursOut(BaseModel):
    weekday: int
    open_time: Optional[time] = None
    close_time: Optional[time] = None

    model_config = {"from_attributes": True}


class BusinessPublicOut(BaseModel):
    id: int
    name: str
    slug: str
    business_type: str
    address: str
    phone: str
    buffer_min: int
    services: list[ServiceOut] = []
    staff: list[StaffOut] = []
    working_hours: list[WorkingHoursOut] = []

    model_config = {"from_attributes": True}


class BookingOut(BaseModel):
    id: int
    reference: str
    business_id: int
    business_name: str = ""
    business_slug: str = ""
    service_id: int
    service_name: str = ""
    staff_id: Optional[int] = None
    staff_name: Optional[str] = None
    customer_name: str
    customer_phone: str
    start_time: datetime
    end_time: datetime
    status: str

    model_config = {"from_attributes": True}


# ---------- public booking ----------

class BookingCreate(BaseModel):
    business_slug: str
    service_id: int
    staff_id: Optional[int] = None
    start_time: datetime  # ISO 8601 with offset, e.g. 2026-12-05T09:30:00+05:30
    customer_name: str = Field(min_length=1, max_length=100)
    customer_phone: str = Field(min_length=6, max_length=20)

    @field_validator("start_time")
    @classmethod
    def must_have_timezone(cls, v: datetime) -> datetime:
        if v.tzinfo is None:
            raise ValueError("start_time must include a timezone offset")
        return v


class BookingLookup(BaseModel):
    reference: str
    phone: str


class BookingReschedule(BaseModel):
    reference: str
    phone: str
    start_time: datetime

    @field_validator("start_time")
    @classmethod
    def must_have_timezone(cls, v: datetime) -> datetime:
        if v.tzinfo is None:
            raise ValueError("start_time must include a timezone offset")
        return v


class AvailabilityDay(BaseModel):
    date: str  # YYYY-MM-DD (IST calendar date)
    slots: list[datetime]  # UTC datetimes


# ---------- owner ----------

class BusinessCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    business_type: str = "clinic"
    address: str = ""
    phone: str = ""
    buffer_min: int = Field(default=0, ge=0, le=60)

    @field_validator("business_type")
    @classmethod
    def valid_type(cls, v: str) -> str:
        if v not in ALLOWED_TYPES:
            raise ValueError("business_type must be 'clinic' or 'salon'")
        return v


class BusinessUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    business_type: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    buffer_min: Optional[int] = Field(default=None, ge=0, le=60)

    @field_validator("business_type")
    @classmethod
    def valid_type(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ALLOWED_TYPES:
            raise ValueError("business_type must be 'clinic' or 'salon'")
        return v


class ServiceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    duration_min: int
    price: int = Field(default=0, ge=0)

    @field_validator("duration_min")
    @classmethod
    def valid_duration(cls, v: int) -> int:
        if v not in ALLOWED_DURATIONS:
            raise ValueError("duration_min must be one of 15, 30, 45, 60")
        return v


class ServiceUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    duration_min: Optional[int] = None
    price: Optional[int] = Field(default=None, ge=0)
    active: Optional[bool] = None

    @field_validator("duration_min")
    @classmethod
    def valid_duration(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v not in ALLOWED_DURATIONS:
            raise ValueError("duration_min must be one of 15, 30, 45, 60")
        return v


class StaffCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class WorkingHoursSet(BaseModel):
    weekday: int = Field(ge=0, le=6)  # 0 = Monday
    open_time: Optional[time] = None  # null = closed
    close_time: Optional[time] = None

    @field_validator("close_time")
    @classmethod
    def close_after_open(cls, v, info):
        open_time = info.data.get("open_time")
        if v is not None and open_time is not None and v <= open_time:
            raise ValueError("close_time must be after open_time")
        return v


class BookingStatusUpdate(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def valid_status(cls, v: str) -> str:
        if v not in ("confirmed", "cancelled", "completed"):
            raise ValueError("status must be confirmed, cancelled or completed")
        return v

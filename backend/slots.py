"""Server-side slot generation and overlap checks.

v1 assumes one timezone (Asia/Kolkata) for the business and the customer;
that is stated in the UI. Working hours are wall-clock times in that zone.
Booking datetimes are stored as UTC in the database and converted back to
IST only for display.

Slot rules:
- For each requested date, candidate slots start at the service duration
  interval from opening time (a 30-minute service gives 09:00, 09:30, ...).
- A candidate is free only if its [start, end + buffer] window does not
  overlap any pending or confirmed booking for the same business. Cancelled
  and completed bookings never block.
- When a staff member is chosen, only that person's bookings block; when
  "any staff" is chosen, every booking for the business blocks (v1 keeps
  one shared calendar per business unless a staff member is picked).
- Slots in the past are never offered.
"""
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

BUSINESS_TZ = ZoneInfo("Asia/Kolkata")
BLOCKING_STATUSES = ("pending", "confirmed")


def overlaps(start, end, intervals) -> bool:
    """True if [start, end) overlaps any interval in ``intervals``."""
    return any(start < iv_end and end > iv_start for iv_start, iv_end in intervals)


def generate_slots(day: date, open_time: time, close_time: time,
                   duration_min: int, buffer_min: int,
                   blocked, now_utc: datetime) -> list:
    """Free slot start times (UTC datetimes) for one day.

    ``blocked`` is a list of (start, end) UTC pairs for pending/confirmed
    bookings. The buffer is a gap enforced between appointments: both the
    candidate window and each blocked window are extended by ``buffer_min``
    after their end, so no two appointments can sit closer than the buffer.
    """
    slots = []
    day_start_ist = datetime.combine(day, open_time, tzinfo=BUSINESS_TZ)
    day_end_ist = datetime.combine(day, close_time, tzinfo=BUSINESS_TZ)
    if day_end_ist <= day_start_ist:
        return slots
    buffered = [(s, e + timedelta(minutes=buffer_min)) for s, e in blocked]
    cursor = day_start_ist
    step = timedelta(minutes=duration_min)
    gap = timedelta(minutes=buffer_min)
    while cursor + step <= day_end_ist:
        start_utc = cursor.astimezone(ZoneInfo("UTC"))
        end_utc = (cursor + step).astimezone(ZoneInfo("UTC"))
        if end_utc > now_utc and not overlaps(start_utc, end_utc + gap, buffered):
            slots.append(start_utc)
        cursor += step
    return slots


def day_window_utc(day: date):
    """(start, end) UTC datetimes covering one IST calendar day."""
    start_ist = datetime.combine(day, time(0, 0), tzinfo=BUSINESS_TZ)
    end_ist = start_ist + timedelta(days=1)
    utc = ZoneInfo("UTC")
    return start_ist.astimezone(utc), end_ist.astimezone(utc)

# Database integrity report

A read-only inspection of the configured local clinic database counted four appointments, one patient record, one knowledge record and four booking counters. No duplicate noncancelled doctor/date/time groups or orphaned appointment references were found in that snapshot. No patient identifiers or contact details were exported.

The local indexes include a unique appointment ID and the partial unique active doctor/date/time index. The local verified Dr. Khurram Mansoor schedule is Monday–Friday 09:00–12:30, seven minutes per slot, weekends closed, Asia/Karachi. No schedule settings or existing care records were changed. Fixtures verify slot constraints, special schedules, off-days, token allocation, cancellation/rebooking and application restart.

Staff lifecycle adds optional active and session version fields with backward-compatible defaults. A production collection-by-collection audit and protected backup/restore rehearsal remain required. The local database has no representative inventory of historical report, staff, lead or conversation records. Isolated test databases were cleaned up by their own test fixtures.

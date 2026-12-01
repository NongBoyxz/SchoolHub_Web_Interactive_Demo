-- Additive, no existing records changed.
CREATE TABLE IF NOT EXISTS school_calendar (
 year INTEGER NOT NULL, term INTEGER NOT NULL CHECK(term IN (1,2)),
 weeks TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 updated_by TEXT NOT NULL REFERENCES users(id), updated_at TEXT NOT NULL,
 PRIMARY KEY(year,term)
);
CREATE TABLE IF NOT EXISTS activity_books (
 kind TEXT NOT NULL CHECK(kind IN ('club','community','scout')),
 target_id TEXT NOT NULL, year INTEGER NOT NULL, term INTEGER NOT NULL CHECK(term IN (1,2)),
 details TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 updated_by TEXT NOT NULL REFERENCES users(id), updated_at TEXT NOT NULL,
 PRIMARY KEY(kind,target_id,year,term)
);
CREATE TABLE IF NOT EXISTS scout_sessions (
 id TEXT PRIMARY KEY, room_id TEXT NOT NULL REFERENCES rooms(id),
 activity_date TEXT NOT NULL CHECK(length(activity_date)=10), term INTEGER NOT NULL CHECK(term IN (1,2)),
 created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, UNIQUE(room_id,activity_date)
);
CREATE TABLE IF NOT EXISTS scout_attendance (
 session_id TEXT NOT NULL REFERENCES scout_sessions(id), student_id TEXT NOT NULL REFERENCES students(id),
 status TEXT CHECK(status IS NULL OR status IN ('มา','สาย','ลา','ขาด')), version INTEGER NOT NULL DEFAULT 1,
 marked_by TEXT NOT NULL REFERENCES users(id), marked_at TEXT NOT NULL, PRIMARY KEY(session_id,student_id)
);
CREATE INDEX IF NOT EXISTS idx_scout_sessions_room_date ON scout_sessions(room_id,activity_date);
CREATE INDEX IF NOT EXISTS idx_scout_attendance_student ON scout_attendance(student_id,session_id);

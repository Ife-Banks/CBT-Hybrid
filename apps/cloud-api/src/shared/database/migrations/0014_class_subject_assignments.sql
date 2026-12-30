CREATE TABLE IF NOT EXISTS class_subjects (
  school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id text NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT class_subjects_pkey PRIMARY KEY (class_id, subject_id, teacher_id)
);

CREATE INDEX IF NOT EXISTS idx_class_subjects_school_teacher
  ON class_subjects (school_id, teacher_id, class_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_school_subject
  ON class_subjects (school_id, subject_id);

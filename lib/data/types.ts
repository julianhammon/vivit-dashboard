// Record shapes. They live in the browser's own database (see db.ts) until
// the school approves accounts, and are shaped so a server database can take
// them over then: every record says where it came from (source, external_id,
// read_only, for the school's own system later) and when it changed
// (created_at, updated_at, and deleted_at, so a sync can tell "deleted" from
// "never existed"). Dates are local calendar dates, "2026-11-13"; times are
// "17:00:00"; moments are ISO 8601.

export const KINDS = ["homework", "test", "quiz", "project", "reading", "other"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  homework: "Homework",
  test: "Test",
  quiz: "Quiz",
  project: "Project",
  reading: "Reading",
  other: "Other",
};

export type Status = "todo" | "doing" | "done";

/** Where a record came from. Only "local" exists until the school's system is connected. */
type Sourced = { source: string; external_id: string | null; read_only: boolean };
type Stamped = { created_at: string; updated_at: string; deleted_at: string | null };

/** The one student on this device. */
export type Profile = {
  id: "me";
  display_name: string | null;
  school: string | null;
  timezone: string | null;
  onboarded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Course = {
  id: string;
  name: string;
  code: string;
  position: number;
} & Sourced &
  Stamped;

export type Assignment = {
  id: string;
  course_id: string | null;
  title: string;
  notes: string | null;
  kind: Kind;
  due_date: string | null;
  due_time: string | null;
  estimate_min: number | null;
  status: Status;
  completed_at: string | null;
  url: string | null;
} & Sourced &
  Stamped;

/** What the editor produces. Saving fills in the rest. */
export type AssignmentDraft = {
  title: string;
  course_id: string | null;
  kind: Kind;
  due_date: string | null;
  due_time: string | null;
  estimate_min: number | null;
  notes: string | null;
};

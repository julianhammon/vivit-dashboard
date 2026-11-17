// Sample data for the first milestone, so the shell can be seen and used
// before real data exists. Due dates are stored as days from today, which
// keeps the sample coherent whatever day the app is opened.
//
// Everything here is replaced by the reader's own data once accounts land.

export type SampleCourse = {
  code: string;
  name: string;
  open: number;
};

export type SampleItem = {
  id: string;
  title: string;
  course: string;
  courseCode: string;
  /** Days from today. Negative is overdue. */
  dueInDays: number;
  dueTime?: string;
  estimateMin?: number;
  note?: string;
};

export const COURSES: SampleCourse[] = [
  { code: "ALG", name: "Algebra II", open: 1 },
  { code: "BIO", name: "Biology", open: 1 },
  { code: "CHM", name: "Chemistry", open: 1 },
  { code: "ENG", name: "English 11", open: 1 },
  { code: "HIS", name: "US History", open: 1 },
  { code: "SPA", name: "Spanish III", open: 1 },
];

export const ITEMS: SampleItem[] = [
  {
    id: "chem-lab",
    title: "Lab report: Titration",
    course: "Chemistry",
    courseCode: "CHM",
    dueInDays: -1,
    estimateMin: 40,
  },
  {
    id: "alg-set",
    title: "Problem set 4.3, questions 1 to 24",
    course: "Algebra II",
    courseCode: "ALG",
    dueInDays: 0,
    dueTime: "11:59 PM",
    estimateMin: 35,
  },
  {
    id: "eng-read",
    title: "Read The Crucible, Act II",
    course: "English 11",
    courseCode: "ENG",
    dueInDays: 0,
    estimateMin: 30,
  },
  {
    id: "his-essay",
    title: "Essay draft: Reconstruction",
    course: "US History",
    courseCode: "HIS",
    dueInDays: 2,
    estimateMin: 120,
    note: "not started",
  },
  {
    id: "bio-test",
    title: "Unit 3 test: Cell respiration",
    course: "Biology",
    courseCode: "BIO",
    dueInDays: 3,
    note: "2 of 5 study sessions",
  },
  {
    id: "spa-quiz",
    title: "Vocabulary quiz, chapter 5",
    course: "Spanish III",
    courseCode: "SPA",
    dueInDays: 6,
  },
];

/** Already finished today, so the progress ring has something to show. */
export const DONE_EARLIER_TODAY = 4;

/** Planned minutes of work for today and the six days after it. */
export const LOAD_NEXT_7_DAYS: { minutes: number; reason?: string }[] = [
  { minutes: 105 },
  { minutes: 45 },
  { minutes: 120, reason: "the essay draft" },
  { minutes: 90 },
  { minutes: 0 },
  { minutes: 30 },
  { minutes: 60 },
];

export const NEXT_TEST = {
  course: "Biology",
  unit: "Unit 3",
  topic: "Cell respiration",
  inDays: 3,
  mastery: 64,
};

export const HABITS: { id: string; name: string; streak: number; done: boolean }[] = [
  { id: "workout", name: "Workout", streak: 5, done: true },
  { id: "read", name: "Read 20 minutes", streak: 12, done: true },
  { id: "sleep", name: "Lights out by 11", streak: 3, done: false },
];

export const STATS = {
  streakDays: 12,
  bestStreak: 19,
  focusMin: 45,
  focusGoalMin: 90,
  level: 7,
  xp: 340,
};

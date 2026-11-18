// A believable week of homework for screenshots and demos, written straight
// into the app's browser database ("vivit", made by Dexie the first time the
// app opens). Dates are relative to the day it runs, so the screens always
// look current. The student is a made-up "Alex"; nothing real goes in.
//
// demoSeedScript() returns JavaScript to run inside a page of the app, after
// the app has opened once there (so the database and its stores exist).

export function demoSeedScript() {
  return `(async () => {
    const pad = (n) => String(n).padStart(2, "0");
    const day = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    };
    const now = new Date().toISOString();
    const stamp = { source: "local", external_id: null, read_only: false, created_at: now, updated_at: now, deleted_at: null };
    const courses = [
      ["c-alg", "Algebra II", "ALG"],
      ["c-bio", "Biology", "BIO"],
      ["c-chm", "Chemistry", "CHM"],
      ["c-eng", "English 11", "ENG"],
      ["c-his", "US History", "HIS"],
    ].map(([id, name, code], position) => ({ id, name, code, position, ...stamp }));
    const item = (id, course_id, title, kind, offset, due_time, estimate_min, done = false) => ({
      id, course_id, title, kind, notes: null, url: null,
      due_date: offset === null ? null : day(offset), due_time, estimate_min,
      status: done ? "done" : "todo", completed_at: done ? now : null, ...stamp,
    });
    const assignments = [
      item("a-1", "c-chm", "Lab report: Titration", "homework", -1, "23:59:00", 40),
      item("a-2", "c-alg", "Problem set 4.3, questions 1 to 24", "homework", 0, "23:59:00", 35),
      item("a-3", "c-eng", "Read The Crucible, Act II", "reading", 0, null, 30),
      item("a-4", "c-chm", "Worksheet 7: Moles", "homework", 0, null, 20, true),
      item("a-5", "c-his", "Essay draft: Reconstruction", "project", 2, null, 120),
      item("a-6", "c-bio", "Unit 3 test: Cell respiration", "test", 3, "08:00:00", 60),
      item("a-7", "c-alg", "Quiz: quadratics", "quiz", 6, null, 20),
    ];
    // Habits with a few weeks of history, and two goals.
    const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
    const habit = (id, name, days, position, since) => ({ id, name, days, position, ...stamp, created_at: daysAgo(since) });
    const habits = [
      habit("h-read", "Read 20 minutes", 127, 0, 30),
      habit("h-gym", "Work out", 0b0101010, 1, 30),
      habit("h-bed", "In bed by 11", 127, 2, 20),
    ];
    const checks = [];
    const check = (habit_id, back) => checks.push({ habit_id, checked_on: day(-back), ...stamp });
    for (let back = 1; back <= 12; back += 1) check("h-read", back);
    // Work out is on Mondays, Wednesdays and Fridays: done on each of the last two weeks' but one.
    const gymDays = [];
    for (let back = 1; back <= 14; back += 1) {
      const d = new Date();
      d.setDate(d.getDate() - back);
      if ([1, 3, 5].includes(d.getDay())) gymDays.push(back);
    }
    gymDays.forEach((back, i) => i !== 3 && check("h-gym", back));
    for (const back of [1, 2, 4, 5, 6, 9, 10, 11]) check("h-bed", back);
    const goal = (id, title, measure, extra) => ({ id, title, measure, exercise: null, unit: null, start_value: null, target_value: null, current_value: null, deadline: null, note: null, achieved_at: null, ...stamp, created_at: daysAgo(30), ...extra });
    const goals = [
      goal("g-books", "Read 12 books this year", "number", { unit: "books", start_value: 0, target_value: 12, current_value: 7, deadline: day(45) }),
      goal("g-college", "Apply to colleges", "steps", { deadline: day(60) }),
    ];
    const steps = ["Pick 5 colleges", "Ask for 2 recommendation letters", "Write the essay", "Send the applications"].map((title, position) => ({
      id: "s-" + position, goal_id: "g-college", title, position, done_at: position < 1 ? now : null, ...stamp, created_at: daysAgo(30),
    }));
    const profile = { id: "me", display_name: "Alex", school: "Centennial Academy", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, onboarded_at: now, created_at: now, updated_at: now };
    // Wait for the app to have made its database and tables; opening it any
    // earlier would make an empty one in their way.
    let db = null;
    for (let attempt = 0; attempt < 40 && !db; attempt += 1) {
      const known = (await indexedDB.databases()).some((d) => d.name === "vivit" && d.version >= 20);
      if (known) {
        db = await new Promise((resolve, reject) => {
          const request = indexedDB.open("vivit");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        if (!db.objectStoreNames.contains("assignments") || !db.objectStoreNames.contains("habits")) {
          db.close();
          db = null;
        }
      }
      if (!db) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!db) throw new Error("The app has not made its database yet.");
    const tx = db.transaction(["profile", "courses", "assignments", "habits", "habit_checks", "goals", "goal_steps"], "readwrite");
    tx.objectStore("profile").put(profile);
    for (const c of courses) tx.objectStore("courses").put(c);
    for (const a of assignments) tx.objectStore("assignments").put(a);
    for (const h of habits) tx.objectStore("habits").put(h);
    for (const c of checks) tx.objectStore("habit_checks").put(c);
    for (const g of goals) tx.objectStore("goals").put(g);
    for (const st of steps) tx.objectStore("goal_steps").put(st);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  })()`;
}

// A sample conversation with the assistant, for screenshots: Alex asks for an
// evening plan, then for the essay in steps, and the steps wait for Confirm.
// Written straight into the panel's saved conversation, so no AI is called.
// "DEMO" stands in for the access code; nothing is sent while it is shown.
export function demoChatScript() {
  const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  const message = (n, role, text, proposals = []) => ({ id: id(n), role, text, proposals, opens: [], status: null, error: null, pending: false });
  const messages = [
    message(1, "user", "Plan my evening."),
    message(
      2,
      "assistant",
      "Here is a plan for tonight, starting now:\n\n1. **Lab report: Titration**, about 40 min. It is overdue, so it goes first.\n2. A 10-minute break.\n3. Problem set 4.3, about 35 min. Due at 11:59 PM.\n4. Read The Crucible, Act II, about 30 min.\n5. Read 20 minutes for your habit, and you are done.\n\nTomorrow, start the Reconstruction essay draft: it is due in two days and needs about 2 hours.",
    ),
    message(3, "user", "Break the essay into steps."),
    message(4, "assistant", "Here are five steps for the Reconstruction essay draft, about 2 hours in all. Save them to the assignment if they look right.", [
      {
        id: id(5),
        state: "waiting",
        label: null,
        undo: null,
        error: null,
        proposal: {
          kind: "save-steps",
          assignment_id: "a-5",
          title: "Essay draft: Reconstruction",
          steps: [
            { text: "Reread the prompt and write a one-sentence thesis", minutes: 15 },
            { text: "Pick 3 pieces of evidence from your notes", minutes: 25 },
            { text: "Outline: thesis, three body paragraphs, conclusion", minutes: 20 },
            { text: "Write the body paragraphs", minutes: 45 },
            { text: "Write the intro and conclusion, then reread", minutes: 15 },
          ],
        },
      },
    ]),
  ];
  return `localStorage.setItem("vivit.assistant.code", "DEMO"); localStorage.setItem("vivit.assistant.chat.v1", ${JSON.stringify(JSON.stringify(messages))}); true`;
}

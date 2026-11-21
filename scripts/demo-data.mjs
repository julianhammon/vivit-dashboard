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
    // Habits with months of history, and four goals.
    const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
    const habit = (id, name, days, position, since) => ({ id, name, days, position, ...stamp, created_at: daysAgo(since) });
    const habits = [
      habit("h-read", "Read 20 minutes", 127, 0, 150),
      habit("h-gym", "Work out", 0b0101010, 1, 150),
      habit("h-bed", "In bed by 11", 127, 2, 100),
    ];
    const checks = [];
    const gymDone = [];
    const check = (habit_id, back) => {
      checks.push({ habit_id, checked_on: day(-back), ...stamp });
      if (habit_id === "h-gym") gymDone.push(back);
    };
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
    // Older history, for Level Up's months-long view: mostly kept up, with misses.
    for (let back = 14; back <= 150; back += 1) if ((back * 7) % 10 >= 2) check("h-read", back);
    for (let back = 15; back <= 150; back += 1) {
      const d = new Date();
      d.setDate(d.getDate() - back);
      if ([1, 3, 5].includes(d.getDay()) && back % 9 !== 0) check("h-gym", back);
    }
    for (let back = 12; back <= 100; back += 1) if (back % 3 !== 0) check("h-bed", back);
    // Weights are kept in kilograms; the demo thinks in pounds.
    const kg = (lb) => Math.round(lb * 0.45359237 * 100) / 100;
    const goal = (id, title, measure, extra) => ({ id, title, measure, exercise: null, unit: null, start_value: null, target_value: null, current_value: null, deadline: null, note: null, achieved_at: null, ...stamp, created_at: daysAgo(30), ...extra });
    const goals = [
      goal("g-books", "Read 12 books this year", "number", { unit: "books", start_value: 0, target_value: 12, current_value: 7, deadline: day(45) }),
      goal("g-college", "Apply to colleges", "steps", { deadline: day(60) }),
      goal("g-laptop", "Save for a laptop", "money", { start_value: 0, target_value: 800, current_value: 410, deadline: day(75), created_at: daysAgo(56) }),
      goal("g-bench", "Bench 185", "lift", { exercise: "Bench press", start_value: kg(135), target_value: kg(185), created_at: daysAgo(56) }),
    ];
    // Each update to the goals kept by hand, for their charts.
    const goalEntries = [];
    const entry = (goal_id, value, back) => goalEntries.push({ id: "ge-" + goalEntries.length, goal_id, value, at: daysAgo(back), ...stamp });
    [[0, 56], [120, 49], [160, 42], [200, 35], [260, 27], [300, 20], [340, 13], [380, 6], [410, 2]].forEach(([value, back]) => entry("g-laptop", value, back));
    [[3, 30], [4, 24], [5, 15], [6, 8], [7, 3]].forEach(([value, back]) => entry("g-books", value, back));
    // Three routines, and a workout on each Work out day of the last eight weeks, a little heavier every two weeks.
    const plans = [
      { id: "r-push", name: "Push day", exercises: [["Bench press", 3, 8, 135], ["Overhead press", 3, 8, 75], ["Tricep pushdown", 3, 12, 40]] },
      { id: "r-pull", name: "Pull day", exercises: [["Barbell row", 3, 8, 115], ["Lat pulldown", 3, 10, 100], ["Bicep curl", 3, 12, 25]] },
      { id: "r-legs", name: "Leg day", exercises: [["Squat", 3, 6, 155], ["Romanian deadlift", 3, 8, 135], ["Calf raise", 3, 15, 90]] },
    ];
    const routines = plans.map((p, position) => ({
      id: p.id, name: p.name, position,
      exercises: p.exercises.map(([exercise, sets, reps, lb]) => ({ exercise, sets, reps, weight_kg: kg(lb) })),
      ...stamp, created_at: daysAgo(70),
    }));
    const workouts = [];
    const workoutSets = [];
    gymDone.filter((back) => back <= 56).sort((a, b) => b - a).forEach((back, i) => {
      const plan = plans[i % 3];
      const start = new Date();
      start.setDate(start.getDate() - back);
      start.setHours(16, 10 + (i % 4) * 5, 0, 0);
      const end = new Date(start.getTime() + (48 + (i % 5) * 4) * 60000);
      const id = "w-" + i;
      workouts.push({ id, name: plan.name, started_at: start.toISOString(), ended_at: end.toISOString(), notes: null, routine_id: plan.id, ...stamp, created_at: start.toISOString() });
      const more = Math.floor(i / 6) * 5;
      plan.exercises.forEach(([exercise, sets, reps, lb], position) => {
        for (let n = 1; n <= sets; n += 1) {
          workoutSets.push({
            id: id + "-" + position + "-" + n, workout_id: id, exercise, exercise_position: position, set_number: n,
            reps: n === sets && i % 2 ? reps - 1 : reps, weight_kg: kg(lb + (position === 2 ? Math.floor(i / 12) * 5 : more)),
            duration_s: null, distance_m: null, done: true, ...stamp,
          });
        }
      });
    });
    // Four weeks of sleep, later on Friday and Saturday nights, with a few nights not logged.
    const clockOf = (m) => pad(Math.floor((m % 1440) / 60)) + ":" + pad(m % 60);
    const sleepLogs = [];
    for (let back = 1; back <= 28; back += 1) {
      if ([5, 12, 19].includes(back)) continue;
      const d = new Date();
      d.setDate(d.getDate() - back);
      const late = d.getDay() === 5 || d.getDay() === 6;
      const bed = (late ? 23 * 60 + 40 : 22 * 60 + 20) + ((back * 37) % 100);
      const wake = (late ? 8 * 60 + 30 : 6 * 60 + 20) + ((back * 23) % 45);
      sleepLogs.push({ id: "sl-" + back, night: day(-back), bed_at: clockOf(bed), wake_at: clockOf(wake), minutes: (wake - bed + 1440) % 1440, quality: 2 + ((back * 5) % 4), ...stamp });
    }
    const steps = ["Pick 5 colleges", "Ask for 2 recommendation letters", "Write the essay", "Send the applications"].map((title, position) => ({
      id: "s-" + position, goal_id: "g-college", title, position, done_at: position < 1 ? now : null, ...stamp, created_at: daysAgo(30),
    }));
    // Two flashcard decks: one for Friday's biology test, one for Monday's algebra quiz.
    const deck = (id, title, course_id, assignment_id, position) => ({ id, title, course_id, assignment_id, position, ...stamp });
    const decks = [deck("d-bio", "Cell respiration", "c-bio", "a-6", 0), deck("d-alg", "Quadratics", "c-alg", "a-7", 1)];
    // Spaced-repetition memory: most biology cards reviewed two days ago and known; the rest new and due.
    const reviewed = { due: daysAgo(-4), stability: 8, difficulty: 5, elapsed_days: 0, scheduled_days: 6, learning_steps: 0, reps: 2, lapses: 0, state: 2, last_review: daysAgo(2) };
    const unseen = { due: now, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0, last_review: null };
    const card = (deck_id, position, front, back, distractors) => ({
      id: deck_id + "-" + position, deck_id, front, back, distractors, position,
      ...(deck_id === "d-bio" && position < 6 ? reviewed : unseen),
      ...stamp,
    });
    const cards = [
      card("d-bio", 0, "Where in the cell does glycolysis happen?", "In the cytoplasm", ["In the mitochondrial matrix", "In the nucleus", "On the inner mitochondrial membrane"]),
      card("d-bio", 1, "What does glycolysis split glucose into?", "Two molecules of pyruvate", ["Two molecules of lactate", "Six molecules of carbon dioxide", "Two molecules of acetyl-CoA"]),
      card("d-bio", 2, "Where does the Krebs cycle take place?", "In the mitochondrial matrix", ["In the cytoplasm", "In the thylakoid", "On the cell membrane"]),
      card("d-bio", 3, "Which stage makes the most ATP?", "The electron transport chain", ["Glycolysis", "The Krebs cycle", "Fermentation"]),
      card("d-bio", 4, "What is the final electron acceptor in aerobic respiration?", "Oxygen", ["Carbon dioxide", "NADH", "Water"]),
      card("d-bio", 5, "About how many ATP does one glucose yield in aerobic respiration?", "About 30 to 32", ["About 2", "About 6", "About 100"]),
      card("d-bio", 6, "What do muscle cells make when they run short of oxygen?", "Lactic acid", ["Ethanol", "Glucose", "Pyruvic acid"]),
      card("d-bio", 7, "Which gas is released in the Krebs cycle?", "Carbon dioxide", ["Oxygen", "Nitrogen", "Hydrogen"]),
      card("d-alg", 0, "What is the quadratic formula?", "x = (-b ± √(b² - 4ac)) / 2a", ["x = (-b ± √(b² + 4ac)) / 2a", "x = (b ± √(b² - 4ac)) / 2a", "x = -b / 2a"]),
      card("d-alg", 1, "What does the discriminant tell you?", "How many real roots there are", ["Where the vertex is", "Which way the parabola opens", "The y-intercept"]),
      card("d-alg", 2, "What is the vertex's x-coordinate for y = ax² + bx + c?", "-b / 2a", ["b / 2a", "-2a / b", "c / a"]),
      card("d-alg", 3, "Factor x² - 9.", "(x - 3)(x + 3)", ["(x - 3)²", "(x - 9)(x + 1)", "(x + 3)²"]),
    ];
    // Campus XP needs history: five weeks of finished homework, mostly on time,
    // a Spanish deck reviewed most days, focus sessions and a few quizzes.
    // None of it touches the decks for the coming biology test and algebra quiz.
    const pastTitles = [
      ["c-alg", "Problem set 4.2"], ["c-eng", "Read The Crucible, Act I"], ["c-chm", "Worksheet 6: Stoichiometry"], ["c-his", "Reading: The Gilded Age"],
      ["c-bio", "Lab: Yeast fermentation"], ["c-alg", "Problem set 4.1"], ["c-eng", "Journal: The Salem trials"], ["c-chm", "Lab report: Density"],
      ["c-his", "Map work: Westward expansion"], ["c-bio", "Worksheet: Enzymes"], ["c-alg", "Problem set 3.6"], ["c-eng", "Vocabulary list 9"],
      ["c-chm", "Worksheet 5: Moles and mass"], ["c-his", "Primary sources: Lincoln's letters"], ["c-bio", "Reading: Chapter 6"], ["c-alg", "Problem set 3.5"],
      ["c-eng", "Essay outline: The American Dream"], ["c-chm", "Pre-lab: Titration"],
    ];
    [3, 5, 8, 9, 11, 12, 15, 16, 18, 19, 22, 23, 25, 26, 29, 30, 32, 33].forEach((back, i) => {
      const [course_id, title] = pastTitles[i];
      const late = i % 6 === 5;
      const finished = new Date();
      finished.setDate(finished.getDate() - back + (late ? 1 : 0));
      finished.setHours(late ? 16 : 20, 30, 0, 0);
      assignments.push({ ...item("p-" + i, course_id, title, "homework", -back, null, 30, true), completed_at: finished.toISOString(), created_at: daysAgo(back + 4) });
    });
    const verbs = [
      ["to be (lasting)", "ser"], ["to be (for now)", "estar"], ["to have", "tener"], ["to go", "ir"], ["to make or do", "hacer"],
      ["to be able to", "poder"], ["to say", "decir"], ["to see", "ver"], ["to give", "dar"], ["to know a fact", "saber"],
    ];
    decks.push(deck("d-spa", "Spanish verbs", null, null, 2));
    const learned = { due: daysAgo(-3), stability: 12, difficulty: 4.5, elapsed_days: 0, scheduled_days: 5, learning_steps: 0, reps: 6, lapses: 0, state: 2, last_review: daysAgo(1) };
    verbs.forEach(([english, spanish], position) => {
      const others = verbs.filter((v) => v[1] !== spanish).slice(position % 4, position % 4 + 3).map((v) => v[1]);
      cards.push({ id: "d-spa-" + position, deck_id: "d-spa", front: "Spanish for " + english + "?", back: spanish, distractors: others, position, ...learned, ...stamp });
    });
    const reviews = [];
    [[1, 18], [2, 24], [4, 20], [6, 30], [8, 22], [9, 26], [11, 18], [13, 28], [15, 20], [16, 24], [18, 16], [20, 30], [22, 22], [23, 20], [25, 18], [27, 26], [29, 20]].forEach(([back, count]) => {
      for (let n = 0; n < count; n += 1) {
        const at = new Date();
        at.setDate(at.getDate() - back);
        at.setHours(19, 0, n * 20, 0);
        reviews.push({ id: "rv-" + back + "-" + n, card_id: "d-spa-" + (n % 10), deck_id: "d-spa", rating: n % 7 === 0 ? 2 : 3, reviewed_at: at.toISOString(), before: unseen, ...stamp, created_at: at.toISOString() });
      }
    });
    const focusSessions = [2, 3, 7, 9, 10, 14, 16, 17, 21, 23, 24, 28, 30].map((back, i) => {
      const start = new Date();
      start.setDate(start.getDate() - back);
      start.setHours(17, 30, 0, 0);
      return { id: "f-" + back, kind: "focus", started_at: start.toISOString(), minutes: i % 3 === 0 ? 50 : 25, stopped_at: null, label: ["Chemistry review", "Essay draft", "Algebra practice"][i % 3], assignment_id: null, deck_id: null, ...stamp, created_at: start.toISOString() };
    });
    const quizzes = [[6, 8, 10], [13, 9, 10], [20, 7, 10], [27, 6, 10]].map(([back, correct, total]) => {
      const at = new Date();
      at.setDate(at.getDate() - back);
      at.setHours(19, 40, 0, 0);
      return { id: "q-" + back, deck_id: "d-spa", correct, total, taken_at: at.toISOString(), ...stamp, created_at: at.toISOString() };
    });
    const profile = { id: "me", display_name: "Alex", school: "Centennial Academy", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, onboarded_at: now, weight_unit: "lb", created_at: now, updated_at: now };
    // Wait for the app to have made its database and tables; opening it any
    // earlier would make an empty one in their way.
    let db = null;
    for (let attempt = 0; attempt < 40 && !db; attempt += 1) {
      const known = (await indexedDB.databases()).some((d) => d.name === "vivit" && d.version >= 50);
      if (known) {
        db = await new Promise((resolve, reject) => {
          const request = indexedDB.open("vivit");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        if (!db.objectStoreNames.contains("assignments") || !db.objectStoreNames.contains("decks") || !db.objectStoreNames.contains("workouts")) {
          db.close();
          db = null;
        }
      }
      if (!db) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!db) throw new Error("The app has not made its database yet.");
    const tx = db.transaction(
      ["profile", "courses", "assignments", "habits", "habit_checks", "goals", "goal_steps", "goal_entries", "decks", "cards", "card_reviews", "focus_sessions", "quiz_attempts", "routines", "workouts", "workout_sets", "sleep_logs"],
      "readwrite",
    );
    tx.objectStore("profile").put(profile);
    for (const c of courses) tx.objectStore("courses").put(c);
    for (const a of assignments) tx.objectStore("assignments").put(a);
    for (const h of habits) tx.objectStore("habits").put(h);
    for (const c of checks) tx.objectStore("habit_checks").put(c);
    for (const g of goals) tx.objectStore("goals").put(g);
    for (const st of steps) tx.objectStore("goal_steps").put(st);
    for (const d of decks) tx.objectStore("decks").put(d);
    for (const c of cards) tx.objectStore("cards").put(c);
    for (const e of goalEntries) tx.objectStore("goal_entries").put(e);
    for (const r of routines) tx.objectStore("routines").put(r);
    for (const w of workouts) tx.objectStore("workouts").put(w);
    for (const s of workoutSets) tx.objectStore("workout_sets").put(s);
    for (const l of sleepLogs) tx.objectStore("sleep_logs").put(l);
    for (const r of reviews) tx.objectStore("card_reviews").put(r);
    for (const f of focusSessions) tx.objectStore("focus_sessions").put(f);
    for (const q of quizzes) tx.objectStore("quiz_attempts").put(q);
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
  const pad = (n) => String(n).padStart(2, "0");
  const local = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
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
    message(6, "user", "Slept 10:45 to 6:50, it was good. Tick off reading and put $20 in the laptop fund."),
    message(7, "assistant", "All three are on one card for you to confirm.", [
      {
        id: id(8),
        state: "waiting",
        label: null,
        undo: null,
        error: null,
        proposal: {
          kind: "records",
          title: "Make these 3 changes?",
          done: "Made 3 changes",
          lines: ["Log last night: 10:45 PM to 6:50 AM, 8h 5m, Good", "Tick off “Read 20 minutes” for today", "“Save for a laptop”: add $20, making $430 of $800"],
          ops: [
            { op: "log-sleep", night: local(-1), bed_at: "22:45", wake_at: "06:50", quality: 4 },
            { op: "tick-habit", habit_id: "h-read", date: local(0), done: true },
            { op: "change-goal", id: "g-laptop", add: 20 },
          ],
        },
      },
    ]),
  ];
  return `localStorage.setItem("vivit.assistant.code", "DEMO"); localStorage.setItem("vivit.assistant.chat.v1", ${JSON.stringify(JSON.stringify(messages))}); true`;
}

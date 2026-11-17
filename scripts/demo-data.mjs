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
    const profile = { id: "me", display_name: "Alex", school: "Centennial Academy", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, onboarded_at: now, created_at: now, updated_at: now };
    // Wait for the app to have made its database and tables; opening it any
    // earlier would make an empty one in their way.
    let db = null;
    for (let attempt = 0; attempt < 40 && !db; attempt += 1) {
      const known = (await indexedDB.databases()).some((d) => d.name === "vivit" && d.version >= 10);
      if (known) {
        db = await new Promise((resolve, reject) => {
          const request = indexedDB.open("vivit");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        if (!db.objectStoreNames.contains("assignments")) {
          db.close();
          db = null;
        }
      }
      if (!db) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!db) throw new Error("The app has not made its database yet.");
    const tx = db.transaction(["profile", "courses", "assignments"], "readwrite");
    tx.objectStore("profile").put(profile);
    for (const c of courses) tx.objectStore("courses").put(c);
    for (const a of assignments) tx.objectStore("assignments").put(a);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  })()`;
}

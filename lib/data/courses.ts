"use client";

import { db, now, saver, useLive } from "@/lib/data/db";
import type { Course } from "@/lib/data/types";

export type CourseInput = { name: string; code: string };

/** Courses in the order they were added. */
export function useCourses() {
  return useLive(async () => {
    const rows = await db.courses.filter((c) => !c.deleted_at).toArray();
    return rows.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  });
}

/** Adds several courses at once, in order, after any that exist. */
export function useAddCourses() {
  return saver(async (courses: CourseInput[]): Promise<Course[]> => {
    if (courses.length === 0) return [];
    const existing = await db.courses.toArray();
    const start = existing.reduce((max, c) => Math.max(max, c.position + 1), 0);
    const stamp = now();
    const rows: Course[] = courses.map((c, i) => ({
      id: crypto.randomUUID(),
      name: c.name.trim(),
      code: c.code.trim().toUpperCase(),
      position: start + i,
      source: "local",
      external_id: null,
      read_only: false,
      created_at: stamp,
      updated_at: stamp,
      deleted_at: null,
    }));
    await db.courses.bulkAdd(rows);
    return rows;
  }, "Could not save the courses");
}

export function useUpdateCourse() {
  return saver(async ({ id, ...patch }: { id: string } & Partial<CourseInput>) => {
    await db.courses.update(id, { ...patch, ...(patch.code ? { code: patch.code.trim().toUpperCase() } : {}), updated_at: now() });
  }, "Could not save the course");
}

/** Removes a course. Its assignments stay and simply lose the course label. */
export function useRemoveCourse() {
  return saver(async (id: string) => {
    await db.courses.update(id, { deleted_at: now(), updated_at: now() });
  }, "Could not remove the course");
}

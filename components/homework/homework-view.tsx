"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Card, GroupLabel, Skeleton } from "@/components/common/card";
import { ViewFrame } from "@/components/common/view-frame";
import { AssignmentRow } from "@/components/homework/assignment-row";
import { useAssignments } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import type { Assignment, Course } from "@/lib/data/types";
import { attention } from "@/lib/domain/attention";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type Grouping = "due" | "course";

export function HomeworkView() {
  const now = useNow();
  const assignments = useAssignments();
  const courses = useCourses();
  const openEditor = useUI((s) => s.openEditor);
  const [grouping, setGrouping] = useState<Grouping>("due");
  const [showDone, setShowDone] = useState(false);

  const items = (assignments.data ?? []).filter((a) => !a.deleted_at);
  const courseById = new Map((courses.data ?? []).map((c) => [c.id, c]));
  const open = items.filter((a) => a.status !== "done");
  const done = items
    .filter((a) => a.status === "done")
    .sort((a, b) => ((a.completed_at ?? "") > (b.completed_at ?? "") ? -1 : 1))
    .slice(0, 30);

  const loading = assignments.isPending || !now;

  return (
    <ViewFrame
      view="homework"
      actions={
        <ActionButton tone="gold" onClick={() => openEditor()}>
          <Plus />
          Add assignment
        </ActionButton>
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] leading-[1.08] font-medium md:text-[38px]">Homework</h1>
          <p className="mt-1.5 text-[14px] text-ink-2">
            {loading ? " " : open.length === 0 ? "Nothing open." : `${open.length} open`}
          </p>
        </div>
        <div role="tablist" aria-label="Group by" className="flex overflow-hidden rounded-sm border border-line-strong text-[12.5px] pointer-coarse:text-[14px]">
          {(
            [
              ["due", "By due date"],
              ["course", "By course"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={grouping === value}
              onClick={() => setGrouping(value)}
              className={cn(
                "px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-inset pointer-coarse:px-3.5 pointer-coarse:py-2",
                grouping === value ? "bg-hover text-ink" : "text-ink-3 hover:text-ink-2",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {assignments.isError ? (
          <Card title="Could not load">
            <p className="px-3.5 py-3 text-[13.5px] text-ink-2">Check the connection and try again.</p>
          </Card>
        ) : loading ? (
          <Card title="Assignments">
            <div className="space-y-3 p-3.5">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          </Card>
        ) : items.length === 0 ? (
          <EmptyState onAdd={() => openEditor()} />
        ) : grouping === "due" ? (
          <ByDue items={items} courseById={courseById} now={now} />
        ) : (
          <ByCourse open={open} courses={courses.data ?? []} courseById={courseById} now={now} />
        )}

        {!loading && done.length > 0 && (
          <Card
            title="Done"
            aside={
              <button
                type="button"
                onClick={() => setShowDone((v) => !v)}
                aria-expanded={showDone}
                className="ml-auto flex items-center gap-1 text-[12px] text-ink-3 outline-none hover:text-ink focus-visible:text-gold pointer-coarse:text-[13px]"
              >
                {showDone ? "Hide" : `Show ${done.length}`}
                <ChevronDown className={cn("size-3.5 transition-transform", showDone && "rotate-180")} strokeWidth={2} />
              </button>
            }
          >
            {showDone && (
              <ul className="py-1.5">
                {done.map((item) => (
                  <AssignmentRow key={item.id} item={item} course={courseById.get(item.course_id ?? "")} now={now} />
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <AddFab />
    </ViewFrame>
  );
}

function ByDue({ items, courseById, now }: { items: Assignment[]; courseById: Map<string, Course>; now: Date | null }) {
  if (!now) return null;
  const groups = attention(items, now);
  const sections = [
    { key: "overdue", label: "Overdue", hot: true, rows: groups.overdue },
    { key: "today", label: "Today", hot: false, rows: groups.today },
    { key: "upcoming", label: "Next 7 days", hot: false, rows: groups.upcoming },
    { key: "later", label: "Later", hot: false, rows: groups.later },
    { key: "undated", label: "No date", hot: false, rows: groups.undated },
  ].filter((s) => s.rows.length > 0);

  if (sections.length === 0) {
    return (
      <Card title="All done">
        <p className="px-3.5 py-3 text-[13.5px] text-ink-2">Everything open is finished. Nice.</p>
      </Card>
    );
  }

  return (
    <Card title="Open">
      <div className="pb-1.5">
        {sections.map((section) => (
          <div key={section.key}>
            <GroupLabel hot={section.hot}>
              {section.label} · {section.rows.length}
            </GroupLabel>
            <ul>
              {section.rows.map((item) => (
                <AssignmentRow key={item.id} item={item} course={courseById.get(item.course_id ?? "")} now={now} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

function ByCourse({
  open,
  courses,
  courseById,
  now,
}: {
  open: Assignment[];
  courses: Course[];
  courseById: Map<string, Course>;
  now: Date | null;
}) {
  const sorted = [...open].sort((a, b) => (a.due_date ?? "9999") < (b.due_date ?? "9999") ? -1 : 1);
  const sections = [
    ...courses.map((course) => ({ key: course.id, label: course.name, rows: sorted.filter((a) => a.course_id === course.id) })),
    { key: "none", label: "No course", rows: sorted.filter((a) => !a.course_id || !courseById.has(a.course_id)) },
  ].filter((s) => s.rows.length > 0);

  if (sections.length === 0) {
    return (
      <Card title="All done">
        <p className="px-3.5 py-3 text-[13.5px] text-ink-2">Everything open is finished. Nice.</p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 @[760px]:grid-cols-2">
      {sections.map((section) => (
        <Card key={section.key} title={section.label} aside={<span className="ml-auto text-[11.5px] text-ink-3 tabular">{section.rows.length}</span>}>
          <ul className="py-1.5">
            {section.rows.map((item) => (
              <AssignmentRow key={item.id} item={item} course={courseById.get(item.course_id ?? "")} now={now} />
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <section className="rounded-lg border border-line bg-panel px-5 py-8 text-center">
      <h2 className="font-display text-[24px] leading-tight font-medium">No assignments yet</h2>
      <p className="mx-auto mt-2 max-w-[380px] text-[14px] leading-relaxed text-ink-2">
        Add one the way you would say it, like <span className="text-ink">“chem lab due friday 5pm”</span>, and VIVIT fills in the
        details.
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-md bg-gold px-4 text-[14px] font-medium text-black outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 pointer-coarse:h-12 pointer-coarse:text-[15px]"
      >
        <Plus className="size-4" strokeWidth={2} />
        Add assignment
      </button>
    </section>
  );
}

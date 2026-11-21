"use client";

import { useState, useSyncExternalStore } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/common/action-button";
import { ChoiceChips, FieldLabel, TextInput, inputClass } from "@/components/common/field";
import { ViewFrame } from "@/components/common/view-frame";
import { APP_MILESTONE, APP_VERSION } from "@/lib/app";
import { useAddCourses, useCourses, useRemoveCourse, useUpdateCourse } from "@/lib/data/courses";
import { useProfile, useUpdateProfile } from "@/lib/data/profile";
import type { Course, Profile } from "@/lib/data/types";
import { isIos, isStandalone, subscribeToDisplayMode } from "@/lib/device";
import { courseCode, uniqueCode } from "@/lib/domain/course-code";
import { DEFAULT_WEIGHT_UNIT, type WeightUnit } from "@/lib/domain/units";
import { useUI } from "@/lib/ui-store";

type InstallState = "unknown" | "installed" | "ios-browser" | "browser";

function installState(): InstallState {
  if (isStandalone()) return "installed";
  return isIos() ? "ios-browser" : "browser";
}

export function SettingsView() {
  const profile = useProfile();
  const install = useSyncExternalStore<InstallState>(subscribeToDisplayMode, installState, () => "unknown");
  const resetLayout = useUI((s) => s.resetLayout);

  return (
    <ViewFrame view="settings">
      <div className="mx-auto max-w-[620px] md:py-4">
        <h1 className="font-display text-[34px] leading-[1.1] font-medium md:text-[38px]">Settings</h1>

        {profile.data ? <ProfileSection key={profile.data.updated_at} profile={profile.data} /> : <Section title="You"><Row label="Loading">…</Row></Section>}

        <CoursesSection />

        {profile.data && <WorkoutsSection profile={profile.data} />}

        <Section title="On your phone" badge={install === "installed" ? "Installed" : undefined}>
          {install === "installed" ? (
            <Row label="Home Screen">VIVIT is running as an app from your Home Screen.</Row>
          ) : (
            <>
              <Row label="iPhone and iPad">
                Open this page in Safari, tap <b className="font-medium text-ink">Share</b>, then{" "}
                <b className="font-medium text-ink">Add to Home Screen</b>. It opens full screen with its own icon, like any
                other app.
              </Row>
              <Row label="Android">
                Open the browser menu and choose <b className="font-medium text-ink">Install app</b> or{" "}
                <b className="font-medium text-ink">Add to Home screen</b>.
              </Row>
            </>
          )}
        </Section>

        <Section title="Reminders" badge="Later">
          <Row label="Status">
            Reminders on your phone need a server that knows what is due, so they wait until the school approves accounts.
            Everything else works without one.
          </Row>
        </Section>

        <Section title="Layout">
          <Row
            label="Panels and tabs"
            action={
              <ActionButton
                onClick={() => {
                  resetLayout();
                  toast("Layout reset");
                }}
              >
                Reset
              </ActionButton>
            }
          >
            Put the sidebar, the assistant and the open tabs back to how they started.
          </Row>
          <Row label="Shortcuts">
            <kbd className="font-sans text-ink">Ctrl K</kbd> search and commands, <kbd className="font-sans text-ink">Ctrl B</kbd>{" "}
            sidebar, <kbd className="font-sans text-ink">Ctrl J</kbd> assistant.
          </Row>
        </Section>

        <Section title="Your data">
          <Row label="Where it is">
            Saved on this device only, in this browser, and VIVIT works with no connection. When you ask the AI assistant or make flashcards from notes,
            your question and whatever it looks up here to answer it (your homework, habits, goals, flashcards, sleep, workouts or name) go to Claude, by
            Anthropic. Nothing you write is kept on a server.
          </Row>
          <Row label="Version">
            {APP_VERSION} · {APP_MILESTONE}
          </Row>
        </Section>
      </div>
    </ViewFrame>
  );
}

function ProfileSection({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const [name, setName] = useState(profile.display_name ?? "");
  const [school, setSchool] = useState(profile.school ?? "");
  const changed = name.trim() !== (profile.display_name ?? "") || school.trim() !== (profile.school ?? "");

  return (
    <Section title="You">
      <form
        className="grid gap-4 px-3.5 py-3.5 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          update.mutate(
            { display_name: name.trim(), school: school.trim() || null },
            { onSuccess: () => toast("Saved"), onError: () => toast.error("Could not save") },
          );
        }}
      >
        <div>
          <FieldLabel htmlFor="s-name">Name</FieldLabel>
          <TextInput id="s-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="s-school">School</FieldLabel>
          <TextInput id="s-school" value={school} maxLength={80} onChange={(e) => setSchool(e.target.value)} />
        </div>
        {changed && (
          <div className="sm:col-span-2">
            <ActionButton tone="gold" type="submit" disabled={update.isPending || !name.trim()}>
              {update.isPending && <Loader2 className="animate-spin" />}
              Save
            </ActionButton>
          </div>
        )}
      </form>
    </Section>
  );
}

function CoursesSection() {
  const courses = useCourses();
  const add = useAddCourses();
  const [name, setName] = useState("");
  const list = courses.data ?? [];

  return (
    <Section title="Courses" id="courses">
      {list.length > 0 && (
        <ul className="divide-y divide-line">
          {list.map((course) => (
            <CourseRow key={`${course.id}-${course.updated_at}`} course={course} />
          ))}
        </ul>
      )}
      <form
        className="flex gap-2 px-3.5 py-3"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = name.trim();
          if (!trimmed) return;
          add.mutate([{ name: trimmed, code: uniqueCode(courseCode(trimmed), list.map((c) => c.code)) }], {
            onSuccess: () => setName(""),
            onError: () => toast.error("Could not add the course"),
          });
        }}
      >
        <input className={inputClass} placeholder="Add a course" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label="New course name" />
        <ActionButton type="submit" disabled={!name.trim() || add.isPending} className="h-10 shrink-0 pointer-coarse:h-12">
          <Plus />
          Add
        </ActionButton>
      </form>
    </Section>
  );
}

function CourseRow({ course }: { course: Course }) {
  const update = useUpdateCourse();
  const remove = useRemoveCourse();
  const [name, setName] = useState(course.name);
  const [code, setCode] = useState(course.code);

  function save() {
    const patch: { name?: string; code?: string } = {};
    if (name.trim() && name.trim() !== course.name) patch.name = name.trim();
    if (code && code !== course.code) patch.code = code;
    if (Object.keys(patch).length) update.mutate({ id: course.id, ...patch }, { onError: () => toast.error("Could not save the course") });
  }

  return (
    <li className="flex items-center gap-3 px-3.5 py-2">
      <input
        aria-label={`Code for ${course.name}`}
        value={code}
        maxLength={4}
        disabled={course.read_only}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        onBlur={save}
        className="h-8 w-14 shrink-0 rounded-[4px] border border-line-strong bg-transparent text-center text-[12px] font-semibold tracking-[0.08em] text-ink-2 uppercase outline-none focus:border-gold-line pointer-coarse:h-10 pointer-coarse:text-[14px]"
      />
      <input
        aria-label="Course name"
        value={name}
        maxLength={80}
        disabled={course.read_only}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className="h-8 min-w-0 flex-1 rounded-[4px] border border-transparent bg-transparent px-1.5 text-[14px] outline-none hover:border-line focus:border-gold-line pointer-coarse:h-10 pointer-coarse:text-[15px]"
      />
      <button
        type="button"
        aria-label={`Remove ${course.name}`}
        disabled={course.read_only}
        onClick={() =>
          remove.mutate(course.id, {
            onSuccess: () => toast(`Removed ${course.name}`, { description: "Its assignments are kept." }),
            onError: () => toast.error("Could not remove the course"),
          })
        }
        className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-11"
      >
        <X className="size-4" strokeWidth={1.8} />
      </button>
    </li>
  );
}

const UNITS: { value: WeightUnit; label: string }[] = [
  { value: "lb", label: "Pounds" },
  { value: "kg", label: "Kilograms" },
];

/** How weights lifted are shown. They are kept in kilograms, so switching changes nothing saved. */
function WorkoutsSection({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const unit = profile.weight_unit ?? DEFAULT_WEIGHT_UNIT;
  return (
    <Section title="Workouts">
      <Row label="Weights in">
        <span className="mb-2 block">Shown on workouts, routines, bests and lift goals. Switching later changes nothing you have logged.</span>
        <ChoiceChips label="Weights in" options={UNITS} value={unit} onChange={(v) => v && v !== unit && update.mutate({ weight_unit: v })} />
      </Row>
    </Section>
  );
}

function Section({ title, badge, id, children }: { title: string; badge?: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-6 scroll-mt-4 rounded-lg border border-line bg-panel">
      <header className="flex h-10 items-center justify-between border-b border-line px-3.5">
        <h2 className="font-display text-[17px] leading-none font-medium">{title}</h2>
        {badge && <span className="label-caps text-gold">{badge}</span>}
      </header>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Row({ label, action, children }: { label: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium pointer-coarse:text-[15px]">{label}</div>
        <div className="mt-0.5 text-[13px] leading-snug break-words text-ink-2 pointer-coarse:text-[14.5px]">{children}</div>
      </div>
      {action}
    </div>
  );
}

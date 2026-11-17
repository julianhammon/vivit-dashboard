"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Share, X } from "lucide-react";
import { SetupFrame } from "@/components/setup/setup-frame";
import { FieldLabel, FormError, TextInput, inputClass } from "@/components/common/field";
import { APP_HOST } from "@/lib/app";
import { useAddCourses, useCourses } from "@/lib/data/courses";
import { useProfile, useUpdateProfile } from "@/lib/data/profile";
import { isIos, isStandalone, subscribeToDisplayMode } from "@/lib/device";
import { courseCode, uniqueCode } from "@/lib/domain/course-code";
import { cn } from "@/lib/utils";

const SUGGESTED = [
  "Algebra II",
  "Geometry",
  "Pre-Calculus",
  "Calculus",
  "Biology",
  "Chemistry",
  "Physics",
  "English",
  "US History",
  "World History",
  "Government",
  "Spanish",
  "French",
  "Computer Science",
  "Art",
  "PE",
];

type DraftCourse = { key: string; name: string; code: string };
type Step = "you" | "courses" | "phone";

const primary =
  "flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-gold text-[15px] font-medium text-black outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-60 pointer-coarse:h-12";
const secondary =
  "flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong px-4 text-[15px] text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-12";

/** The first time VIVIT opens on a device. Everything here can be changed later in Settings, and stays on this device. */
export function SetupFlow() {
  const router = useRouter();
  const profile = useProfile();
  const existingCourses = useCourses();
  const updateProfile = useUpdateProfile();
  const addCourses = useAddCourses();
  const install = useSyncExternalStore(
    subscribeToDisplayMode,
    () => (isStandalone() ? "installed" : isIos() ? "ios" : "other"),
    () => "unknown",
  );

  const [step, setStep] = useState<Step>("you");
  const [name, setName] = useState("");
  const [school, setSchool] = useState("Centennial Academy");
  const [courses, setCourses] = useState<DraftCourse[]>([]);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile.data?.onboarded_at) router.replace("/");
  }, [profile.data?.onboarded_at, router]);

  const steps: Step[] = install === "installed" ? ["you", "courses"] : ["you", "courses", "phone"];
  const index = steps.indexOf(step);
  const last = index === steps.length - 1;

  function addCourse(courseName: string) {
    const trimmed = courseName.trim();
    if (!trimmed || courses.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    const taken = [...courses.map((c) => c.code), ...(existingCourses.data ?? []).map((c) => c.code)];
    setCourses((list) => [...list, { key: crypto.randomUUID(), name: trimmed, code: uniqueCode(courseCode(trimmed), taken) }]);
  }

  function next() {
    setError(null);
    if (step === "you" && !name.trim()) {
      setError("Add the name VIVIT should use.");
      return;
    }
    if (!last) setStep(steps[index + 1]);
    else void finish();
  }

  async function finish() {
    setSaving(true);
    setError(null);
    try {
      await addCourses.mutateAsync(courses.map(({ name: n, code }) => ({ name: n, code })));
      await updateProfile.mutateAsync({
        display_name: name.trim(),
        school: school.trim() || null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        onboarded_at: new Date().toISOString(),
      });
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Try again.");
      setSaving(false);
    }
  }

  if (profile.isPending) {
    return (
      <SetupFrame>
        <div className="flex justify-center py-6 text-ink-3">
          <Loader2 className="size-5 animate-spin" />
        </div>
      </SetupFrame>
    );
  }

  return (
    <SetupFrame wide>
      <div className="mb-6">
        <div className="flex items-center justify-between text-[12px] text-ink-3">
          <span className="label-caps text-gold">Setup</span>
          <span className="tabular">
            Step {index + 1} of {steps.length}
          </span>
        </div>
        <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-[#272727]">
          <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      {step === "you" && (
        <section>
          <h1 className="font-display text-[30px] leading-tight font-medium">What should VIVIT call you?</h1>
          <div className="mt-6 flex flex-col gap-4">
            <div>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <TextInput
                id="name"
                autoComplete="given-name"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && next()}
                maxLength={60}
              />
            </div>
            <div>
              <FieldLabel htmlFor="school" hint="Optional">
                School
              </FieldLabel>
              <TextInput id="school" value={school} onChange={(e) => setSchool(e.target.value)} maxLength={80} />
            </div>
          </div>
        </section>
      )}

      {step === "courses" && (
        <section>
          <h1 className="font-display text-[30px] leading-tight font-medium">Your courses</h1>
          <p className="mt-2 text-[14px] text-ink-2">Tap to add, or type your own. You can rename them later.</p>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {SUGGESTED.filter((s) => !courses.some((c) => c.name === s)).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => addCourse(suggestion)}
                className="flex h-8 items-center gap-1 rounded-full border border-line-strong pr-3 pl-2 text-[12.5px] text-ink-2 outline-none hover:border-ink-4 hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:text-[14px]"
              >
                <Plus className="size-3.5" strokeWidth={2} />
                {suggestion}
              </button>
            ))}
          </div>

          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addCourse(custom);
              setCustom("");
            }}
          >
            <input
              className={inputClass}
              placeholder="Another course"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={80}
              aria-label="Course name"
            />
            <button type="submit" className={secondary} disabled={!custom.trim()}>
              Add
            </button>
          </form>

          {courses.length > 0 && (
            <ul className="mt-5 divide-y divide-line rounded-lg border border-line bg-panel">
              {courses.map((course) => (
                <li key={course.key} className="flex items-center gap-3 px-3 py-2">
                  <input
                    aria-label={`Code for ${course.name}`}
                    value={course.code}
                    maxLength={4}
                    onChange={(e) =>
                      setCourses((list) =>
                        list.map((c) => (c.key === course.key ? { ...c, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") } : c)),
                      )
                    }
                    className="h-8 w-14 shrink-0 rounded-[4px] border border-line-strong bg-transparent text-center text-[12px] font-semibold tracking-[0.08em] text-ink-2 uppercase outline-none focus:border-gold-line pointer-coarse:h-10 pointer-coarse:text-[14px]"
                  />
                  <span className="min-w-0 flex-1 truncate text-[14px] pointer-coarse:text-[15px]">{course.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${course.name}`}
                    onClick={() => setCourses((list) => list.filter((c) => c.key !== course.key))}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-11"
                  >
                    <X className="size-4" strokeWidth={1.8} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {step === "phone" && (
        <section>
          <h1 className="font-display text-[30px] leading-tight font-medium">Put it on your phone</h1>
          {install === "ios" ? (
            <ol className="mt-5 flex flex-col gap-3 text-[15px]">
              <li className="flex items-start gap-3">
                <Num>1</Num>
                <span>
                  Tap <Share className="inline size-4 -translate-y-px text-gold" strokeWidth={1.8} /> <b className="font-medium">Share</b> in Safari.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Num>2</Num>
                <span>
                  Choose <b className="font-medium">Add to Home Screen</b>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Num>3</Num>
                <span>Open VIVIT from its icon and sign in once. Notifications need this.</span>
              </li>
            </ol>
          ) : (
            <p className="mt-4 text-[14.5px] leading-relaxed text-ink-2">
              On your iPhone, open <b className="font-medium text-ink">{APP_HOST}</b> in Safari, tap{" "}
              <b className="font-medium text-ink">Share</b>, then <b className="font-medium text-ink">Add to Home Screen</b>. It opens
              full screen with its own icon. On Android, use the browser menu and choose{" "}
              <b className="font-medium text-ink">Install app</b>.
            </p>
          )}
        </section>
      )}

      <div className="mt-7">
        <FormError>{error}</FormError>
      </div>

      <div className={cn("mt-4 flex gap-2.5")}>
        {index > 0 && (
          <button type="button" className={secondary} onClick={() => setStep(steps[index - 1])} aria-label="Back">
            <ArrowLeft className="size-4" strokeWidth={1.8} />
          </button>
        )}
        <button type="button" className={primary} onClick={next} disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {last ? "Finish" : step === "courses" && courses.length === 0 ? "Skip for now" : "Continue"}
        </button>
      </div>
    </SetupFrame>
  );
}

function Num({ children }: { children: React.ReactNode }) {
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-full border border-gold-line text-[12px] font-semibold text-gold">
      {children}
    </span>
  );
}

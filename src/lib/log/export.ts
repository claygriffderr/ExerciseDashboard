import { estimateOneRepMax } from "../training/five-three-one";
import { FEELING_LABELS, type Feeling } from "./schema";

/** Rows as they come from the database, trimmed to what the export needs. */
export type ExportWorkoutRow = {
  performedDate: string | null;
  status: "PLANNED" | "COMPLETED" | "SKIPPED";
  title: string;
  phase: string | null;
  weekNumber: number | null;
  /** Which cycle of the program, from 1. */
  cycle: number | null;
  feeling: Feeling | null;
  notes: string | null;
  programName: string | null;
  exercises: {
    name: string;
    section: "WARMUP" | "MAIN" | "SUPPLEMENTAL" | "ACCESSORY";
    custom: boolean;
    equipment: string | null;
    primaryMuscles: string[];
    notes: string | null;
    /** The training max this lift's weights came from when the workout was done (main lifts only). */
    trainingMax: number | null;
    sets: {
      setNumber: number;
      targetReps: number | null;
      targetRepsMax: number | null;
      targetWeight: number | null;
      targetPercent: number | null;
      targetRir: number | null;
      isAmrap: boolean;
      actualReps: number | null;
      actualWeight: number | null;
      completed: boolean;
    }[];
  }[];
};

export type ExportInput = {
  exportedAt: Date;
  from: string | null;
  to: string | null;
  plan: {
    program: string;
    beginnerProgram: boolean;
    experience: string;
    trainingMaxPercentOfMax: number;
    progressionRule: string;
    startDate: string;
    trainingDays: string[];
    choices: Record<string, string>;
    lifts: Record<string, string>;
    trainingMaxes: { lift: string; exercise: string; trainingMax: number }[];
  } | null;
  trainingMaxHistory: { date: string; exercise: string; trainingMax: number; source: string }[];
  workouts: ExportWorkoutRow[];
};

const SECTION_NAMES = { WARMUP: "warm-up", MAIN: "main", SUPPLEMENTAL: "volume", ACCESSORY: "assistance" } as const;

const ABOUT = [
  "Strength training history exported from Exercise Dashboard. Weights are in pounds (lb).",
  "The program is Jim Wendler's 5/3/1. 'trainingMax' is the number each lift's weights are calculated from (85 to 90% of an estimated one-rep max).",
  "Each workout lists its exercises in order. Every set has 'planned' (the program's target, if any) and 'done' (what the person logged).",
  "'asManyAsPossible' sets are done for as many good reps as possible; more reps than planned there is a sign of progress.",
  "Dumbbell weights are per hand. 'feeling' is the person's own rating of the session; 'notes' are their free-text notes.",
  "Skipped workouts are included so gaps and patterns are visible.",
  "'cycle' is which pass through the program a workout belongs to; 'week' is the week within it.",
  "'amrapResults' collects every as-many-as-possible set on a main lift, with an estimated one-rep max (Wendler's formula: weight x reps x 0.0333 + weight) and the training max in use at the time.",
  "'plan.progressionRule' is what the app does to training maxes on its own between cycles.",
].join(" ");

/** Above this many reps, a rep-based one-rep max estimate isn't reliable. */
const RELIABLE_REPS = 10;

export type AmrapResult = {
  date: string;
  cycle: number | null;
  week: number | null;
  lift: string;
  weight: number;
  targetReps: number;
  repsDone: number;
  repsOverTarget: number;
  estimatedOneRepMax: number;
  estimateReliable: boolean;
  trainingMax: number | null;
  trainingMaxPercentOfEstimate: number | null;
};

/** Every logged as-many-as-possible set on a main lift, oldest first, with the arithmetic done. */
export function amrapResults(workouts: ExportWorkoutRow[]): AmrapResult[] {
  const out: AmrapResult[] = [];
  const done = workouts
    .filter((w) => w.status === "COMPLETED" && w.performedDate)
    .sort((a, b) => a.performedDate!.localeCompare(b.performedDate!));
  for (const w of done) {
    for (const e of w.exercises) {
      if (e.section !== "MAIN") continue;
      for (const s of e.sets) {
        if (!s.isAmrap || s.targetReps === null) continue;
        const weight = s.actualWeight ?? s.targetWeight;
        const reps = s.actualReps;
        if (!weight || weight <= 0 || reps === null || reps <= 0) continue;
        const e1rm = Math.round(estimateOneRepMax(weight, reps));
        out.push({
          date: w.performedDate!,
          cycle: w.cycle,
          week: w.weekNumber,
          lift: e.name,
          weight,
          targetReps: s.targetReps,
          repsDone: reps,
          repsOverTarget: reps - s.targetReps,
          estimatedOneRepMax: e1rm,
          estimateReliable: reps <= RELIABLE_REPS,
          trainingMax: e.trainingMax,
          trainingMaxPercentOfEstimate: e.trainingMax && e1rm > 0 ? Math.round((e.trainingMax / e1rm) * 100) : null,
        });
      }
    }
  }
  return out;
}

/** Turn database rows into a self-explaining JSON document for review by a person or an AI. */
export function buildExport(input: ExportInput) {
  const workouts = input.workouts
    .filter((w) => w.status !== "PLANNED" && w.performedDate)
    .sort((a, b) => a.performedDate!.localeCompare(b.performedDate!))
    .map((w) => {
      const exercises = w.exercises.map((e) => ({
        name: e.name,
        section: SECTION_NAMES[e.section],
        ...(e.custom ? { custom: true } : {}),
        ...(e.equipment ? { equipment: e.equipment } : {}),
        ...(e.primaryMuscles.length ? { muscles: e.primaryMuscles } : {}),
        ...(e.notes ? { note: e.notes } : {}),
        ...(e.trainingMax ? { trainingMax: e.trainingMax } : {}),
        sets: e.sets
          .sort((a, b) => a.setNumber - b.setNumber)
          .map((s) => {
            const planned =
              s.targetReps === null && s.targetWeight === null
                ? null
                : {
                    reps: s.targetRepsMax ? `${s.targetReps}-${s.targetRepsMax}` : s.targetReps,
                    weight: s.targetWeight,
                    ...(s.targetPercent ? { percentOfTrainingMax: Math.round(s.targetPercent * 100) } : {}),
                    ...(s.isAmrap ? { asManyAsPossible: true } : {}),
                    ...(s.targetRir !== null ? { repsInReserve: s.targetRir } : {}),
                  };
            const done = s.actualReps !== null || s.actualWeight !== null ? { weight: s.actualWeight, reps: s.actualReps } : null;
            return { set: s.setNumber, planned, done, completed: s.completed };
          }),
      }));
      const logged = exercises.some((e) => e.sets.some((s) => s.done || s.completed));
      return {
        date: w.performedDate!,
        status: w.status === "COMPLETED" ? "completed" : "skipped",
        title: w.title,
        ...(w.programName ? { program: w.programName } : {}),
        ...(w.phase ? { phase: w.phase } : {}),
        ...(w.cycle ? { cycle: w.cycle } : {}),
        ...(w.weekNumber ? { week: w.weekNumber } : {}),
        feeling: w.feeling ? FEELING_LABELS[w.feeling].label : null,
        notes: w.notes,
        ...(w.status === "COMPLETED" && !logged ? { setsLogged: false } : {}),
        exercises: w.status === "SKIPPED" && !logged ? [] : exercises,
      };
    });

  const completed = workouts.filter((w) => w.status === "completed").length;
  return {
    instructionsForAI: AI_PROMPT,
    format: "exercise-dashboard-history",
    version: 2,
    exportedAt: input.exportedAt.toISOString(),
    units: "lb",
    about: ABOUT,
    range: { from: input.from ?? workouts[0]?.date ?? null, to: input.to ?? workouts.at(-1)?.date ?? null },
    summary: {
      workoutsCompleted: completed,
      workoutsSkipped: workouts.length - completed,
      withNotes: workouts.filter((w) => w.notes).length,
    },
    plan: input.plan,
    trainingMaxHistory: input.trainingMaxHistory,
    amrapResults: amrapResults(input.workouts),
    workouts,
  };
}

/** How the app changes training maxes on its own between cycles, in words. */
export function describeProgressionRule(increments: { upper: number; lower: number }): string {
  return (
    `After each cycle the app raises every training max on its own: +${increments.upper} lb for upper-body lifts (bench, press) ` +
    `and +${increments.lower} lb for lower-body lifts (squat, deadlift). A lift whose last set in weeks 1-3 fell short of the ` +
    "week's minimum reps (5, 3 or 1) drops 10% instead. The person can change any training max by hand in Settings."
  );
}

/**
 * Instructions for an AI reviewing the export. Shown on the export page and
 * written into the file itself, so attaching the file is enough.
 */
export const AI_PROMPT = [
  "Review my 5/3/1 strength training history (this JSON file, weights in lb) and recommend a training max (TM) for each lift for my next cycle. The 'about' and 'plan' sections explain the fields, my program and my current TMs. 'plan.progressionRule' is what the app will do by default. Treat your recommendation as a check on that rule, and say plainly when you agree with it.",
  "1. Strength, per lift, per cycle. Use 'amrapResults'. Compare reps done on each as-many-as-possible set to its target (5, 3 or 1). Use the estimated one-rep max (e1RM) only where 'estimateReliable' is true (10 reps or fewer); above that, just treat it as well above target. Look at the best e1RM in each cycle and the trend across cycles, not a single session. A TM is normally 90% of e1RM (see 'plan.trainingMaxPercentOfMax'; 85% on the beginner program). Say whether my current TM is well below, about right, or above that.",
  "2. How it felt. Ratings, best to worst: \"Felt great!\", \"Good\", \"Okay\", \"Could have been better\", \"Totally off my game\". Look for runs of low ratings on a lift, not one bad day. Read the workout and exercise notes for soreness, pain, form breaking down, fatigue, poor sleep, stress or illness. Treat ordinary muscle soreness that fades in a day or three differently from joint pain, sharp pain, or pain that lingers or gets worse.",
  "3. Recommend a TM per lift, using these rules:\n- Raise more than the default only if reps were well above target all cycle (about 3 or more extra reps on every as-many-as-possible set), ratings were mostly good, and there are no pain or form notes. Move toward the TM percentage of e1RM, but by no more than +10 lb for upper body or +20 lb for lower body in one cycle. Keeping the TM a bit light is normal in 5/3/1, so also say if simply keeping the default is reasonable.\n- Keep the default increase when reps met or modestly beat the target and nothing in the notes is concerning.\n- Hold (no change) when reps only just met the target, ratings were mostly low, or notes mention form slipping or soreness that lasted.\n- Lower 5 to 10% when minimum reps were missed, e1RM is trending down, or form or pain notes repeat.\n- Pain (not soreness): don't raise that lift. Suggest a lighter load or an easier variation, and if the pain is sharp, in a joint, or has lasted more than a week, suggest seeing a doctor or physical therapist.\n- Gaps: after two or more weeks with skipped workouts, don't raise; suggest repeating a week or lowering about 10%.",
  "Safety. If I'm on the beginner program ('plan.beginnerProgram'), new to lifting, or older: never suggest a one-rep max test or going to failure, prefer holding or the smallest step (+5 lb), and put form and consistency ahead of bigger numbers. Change only one thing per lift per cycle (don't raise the TM and add volume at the same time). If there are no 'amrapResults' yet, say so and don't recommend TM changes.",
  "Reply with:\n1. A table: lift, current TM, best as-many-as-possible set this cycle (reps vs target), e1RM, ratings and notes in a few words, recommended next TM, and a one-line reason.\n2. Anything in my notes that's a reason to slow down or get checked out.\n3. Up to three other suggestions (assistance work, recovery, consistency).\n4. What's missing or too thin to judge (for example, only one cycle logged), rather than guessing.\n5. Last, a short \"Numbers to enter\" list I can copy into the app, one line per lift, like \"Squat: 215 lb training max\". Use whole 5 lb steps (1 lb for very light lifts). If you agree with the app's numbers, say \"Keep the app's numbers\".",
].join("\n\n");

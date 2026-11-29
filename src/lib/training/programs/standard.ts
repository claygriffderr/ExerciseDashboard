import { AMRAP_GOALS, FIRST_SET_PERCENT, STANDARD_INCREMENTS, WAVE, type LiftSlot } from "../five-three-one";
import { mainLiftBlocks, selfLoadedSets, volumeSets } from "./builders";
import type { PlannedWorkout, ProgramDefinition } from "./types";

/** Wendler's ramp for people new to Boring But Big: 30%, 45%, then 60% from cycle 3 on. */
export const BBB_RAMP = [0.3, 0.45, 0.6] as const;

/** Boring But Big weight for a cycle, as a fraction of the training max. */
export function bbbPercent(setting: number | "ramp", cycle: number): number {
  if (setting !== "ramp") return setting;
  return BBB_RAMP[Math.min(Math.max(cycle, 1), BBB_RAMP.length) - 1];
}

/** Wendler's original Boring But Big day order and assistance. */
const DAYS: { slot: LiftSlot; title: string; accessory: { slug: string; sets: number; reps: number } }[] = [
  { slot: "press", title: "Press day", accessory: { slug: "chin-up", sets: 5, reps: 10 } },
  { slot: "deadlift", title: "Deadlift day", accessory: { slug: "hanging-leg-raise", sets: 5, reps: 15 } },
  { slot: "bench", title: "Bench day", accessory: { slug: "dumbbell-row", sets: 5, reps: 10 } },
  { slot: "squat", title: "Squat day", accessory: { slug: "leg-curl", sets: 5, reps: 10 } },
];

export const standard531: ProgramDefinition = {
  key: "standard",
  name: "Standard 5/3/1",
  tagline: "The classic: one main lift a day, heavy sets, then as much volume as suits you.",
  audience:
    "Lifters who already know the squat, bench press, deadlift and overhead press and can lift with good form. Typically people with at least a few months of steady training.",
  summary:
    "Each session centers on one of the four main lifts. You do three heavy sets that follow a four-week wave, then (depending on the volume you choose) extra sets with a lighter weight to build muscle, then one assistance exercise. Your training max goes up a little after every cycle.",
  benefits: [
    "Slow, steady progress you can keep up for years: about 5 lb a month on upper-body lifts and 10 lb on lower-body lifts.",
    "Starting from a training max below your true max means most sets feel manageable, so you practice good reps instead of grinding.",
    "You choose your volume: Boring But Big's 5×10 adds a lot of work, which is one of the strongest drivers of muscle growth; First Set Last's 5×5 is a moderate middle ground.",
    "The last set of each week shows how you're progressing without needing a max-out day.",
  ],
  whatItInvolves: [
    "Four sessions per program week: press, deadlift, bench, squat. Train 2, 3 or 4 days a week; the next session waits for your next training day.",
    "Warm-up: 40%, 50% and 60% of your training max.",
    "Main sets follow the wave: 5s week (65/75/85%), 3s week (70/80/90%), 5/3/1 week (75/85/95%), then a light deload week.",
    "The last main set is 'as many reps as possible' with good form, leaving a rep or two in reserve.",
    "Extra volume, your choice: Boring But Big (5 sets of 10 at 30 to 60%), First Set Last (5 sets of 5 at your first work-set weight), or none.",
    "One assistance exercise, as in Wendler's original template: chin-ups, hanging leg raises, dumbbell rows or leg curls.",
    "Sessions take about 45 to 75 minutes.",
  ],
  thingsToKnow: [
    "Last-set targets: about " + AMRAP_GOALS[1] + " reps in the 5s week, " + AMRAP_GOALS[2] + " in the 3s week and " + AMRAP_GOALS[3] + " in the 5/3/1 week.",
    "If you can't get the minimum reps on a last set, lower that lift's training max by 10% and build back up.",
    "Boring But Big's 5×10 is demanding. New to 5×10? Wendler suggests starting at 30% for your first cycle, then working up to 50 or 60% (or pick 'Ramp up' and the app does it for you). If you're short on time or recovering poorly, First Set Last is the gentler choice.",
  ],
  sources: [
    { label: "Jim Wendler, 5/3/1: The Simplest and Most Effective Training System for Raw Strength (2nd ed., 2011)" },
    { label: "Jim Wendler, Boring But Big and First Set Last templates, in Beyond 5/3/1 (2013)" },
    { label: "Strength Insider: 5/3/1 program guide", url: "https://strengthinsider.com/workout-programs/531-program/" },
  ],
  daysPerWeekOptions: [2, 3, 4],
  defaultSettings: {
    daysPerWeek: 4,
    variants: { squat: "back-squat", bench: "bench-press", deadlift: "deadlift", press: "overhead-press" },
    trainingMaxPercent: 0.9,
    waveStyle: "classic",
    supplemental: "bbb",
    supplementalPercent: 0.5,
    includeDeload: true,
    increments: STANDARD_INCREMENTS,
    learnWeeks: 0,
  },
  options: [
    {
      key: "supplemental",
      label: "Volume",
      explanation: "How much extra work follows your three main sets. More volume builds more muscle but takes longer and needs more recovery.",
      choices: [
        {
          value: "bbb",
          label: "High: Boring But Big",
          explanation: "5 sets of 10 at a light weight. The most muscle-building work; sessions run about an hour.",
          recommended: true,
        },
        {
          value: "fsl",
          label: "Moderate: First Set Last",
          explanation: "5 sets of 5 at your first work-set weight. Good practice and steady volume in less time.",
        },
        {
          value: "none",
          label: "Low: main sets only",
          explanation: "Just the three main sets and assistance. For busy weeks, or if you do other sports.",
        },
      ],
    },
    {
      key: "supplementalPercent",
      label: "Boring But Big weight",
      explanation: "How heavy the 5 sets of 10 are, as a share of your training max.",
      showWhen: (s) => s.supplemental === "bbb",
      choices: [
        {
          value: 0.3,
          label: "30%",
          explanation: "Gentle start. Wendler's advice if 5×10 is new to you: use it for your first cycle, then move up in Settings.",
        },
        { value: 0.5, label: "50%", explanation: "Wendler's usual starting point. Still hard by the last set.", recommended: true },
        { value: 0.6, label: "60%", explanation: "For when 50% has started to feel easy." },
        {
          value: "ramp",
          label: "Ramp up: 30%, 45%, then 60%",
          explanation: "Wendler's plan for newcomers, done for you: cycle 1 at 30%, cycle 2 at 45%, and 60% from cycle 3 on.",
        },
      ],
    },
    {
      key: "includeDeload",
      label: "Deload week",
      explanation: "A light fourth week that lets your body recover before the next cycle.",
      choices: [
        { value: true, label: "Include it", explanation: "Recommended. Recovery is when you actually get stronger.", recommended: true },
        { value: false, label: "Skip it", explanation: "Three-week cycles. Only if you recover well and deload on your own when needed." },
      ],
    },
    {
      key: "trainingMaxPercent",
      label: "Training max",
      explanation: "All weights are based on a training max, a bit below your true one-rep max.",
      choices: [
        { value: 0.9, label: "90% of max", explanation: "The standard 5/3/1 setting.", recommended: true },
        { value: 0.85, label: "85% of max", explanation: "Lighter, more reps on last sets. Good after a break." },
      ],
    },
  ],
  phases: [{ key: "main", name: "5/3/1 cycles", description: "Repeat four-week cycles, raising the training max each time." }],

  buildIntro() {
    return [];
  },

  buildCycle({ settings, trainingMaxes, gear, cycle }) {
    const weeks: (1 | 2 | 3 | 4)[] = settings.includeDeload ? [1, 2, 3, 4] : [1, 2, 3];
    const out: PlannedWorkout[] = [];
    for (const week of weeks) {
      DAYS.forEach((day, i) => {
        const slug = settings.variants[day.slot];
        const exercises = mainLiftBlocks({ slot: day.slot, exerciseSlug: slug, week, style: settings.waveStyle, tms: trainingMaxes, gear });
        if (week !== 4) {
          if (settings.supplemental === "bbb") {
            exercises.push(
              volumeSets({
                slot: day.slot,
                exerciseSlug: slug,
                percent: bbbPercent(settings.supplementalPercent, cycle),
                sets: 5,
                reps: 10,
                tms: trainingMaxes,
                gear,
                note: "Boring But Big",
              }),
            );
          } else if (settings.supplemental === "fsl") {
            exercises.push(
              volumeSets({
                slot: day.slot,
                exerciseSlug: slug,
                percent: FIRST_SET_PERCENT[week],
                sets: 5,
                reps: 5,
                tms: trainingMaxes,
                gear,
                note: "First Set Last",
              }),
            );
          }
          exercises.push(selfLoadedSets(day.accessory.slug, "ACCESSORY", day.accessory.sets, day.accessory.reps));
        }
        out.push({
          key: `main-c${cycle}-w${week}-d${i + 1}`,
          title: day.title,
          phase: "main",
          week,
          day: i + 1,
          guidance:
            week === 4
              ? "Deload: keep it light and quick. No extra volume today."
              : `${WAVE[week].name}. Last main set: as many good reps as you can, aiming for about ${AMRAP_GOALS[week as 1 | 2 | 3]}.`,
          exercises,
        });
      });
    }
    return out;
  },
};

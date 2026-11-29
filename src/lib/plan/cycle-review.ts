import "server-only";
import { prisma } from "@/lib/db";
import { LIFT_SLOTS } from "@/lib/training/five-three-one";
import type { ActivePlan } from "./store";

export type CycleReview = {
  cycleId: string;
  cycleNumber: number;
  changes: { lift: string; from: number | null; to: number }[];
};

/**
 * When a 5/3/1 cycle has just ended and the next one hasn't started, the
 * training maxes the app picked for it, so the person can check them (for
 * example with an AI review of their export) before the first workout.
 */
export async function pendingCycleReview(userId: string, plan: ActivePlan): Promise<CycleReview | null> {
  if (!plan.mainPhaseStarted) return null;
  const current = await prisma.cycle.findFirst({ where: { enrollmentId: plan.enrollmentId }, orderBy: { number: "desc" } });
  if (!current || current.number < 2) return null;

  const [started, previousMain] = await Promise.all([
    prisma.workout.count({ where: { cycleId: current.id, status: { not: "PLANNED" } } }),
    prisma.workout.count({
      where: { enrollmentId: plan.enrollmentId, status: "COMPLETED", phase: "main", cycle: { number: current.number - 1 } },
    }),
  ]);
  if (started > 0 || previousMain === 0) return null;

  const slugs = LIFT_SLOTS.map(({ slot }) => plan.settings.variants[slot]);
  const exercises = await prisma.exercise.findMany({ where: { slug: { in: slugs }, ownerId: null }, select: { id: true, slug: true } });
  const idBySlug = new Map(exercises.map((e) => [e.slug, e.id]));

  const changes: CycleReview["changes"] = [];
  for (const { slot, label } of LIFT_SLOTS) {
    const exerciseId = idBySlug.get(plan.settings.variants[slot]);
    if (!exerciseId) continue;
    // Read fresh rather than from the plan: the cycle may have been created during this request.
    const [now, before] = await Promise.all([
      prisma.trainingMax.findFirst({
        where: { userId, exerciseId },
        orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
        select: { trainingMax: true },
      }),
      prisma.trainingMax.findFirst({
        where: { userId, exerciseId, createdAt: { lt: current.createdAt } },
        orderBy: { createdAt: "desc" },
        select: { trainingMax: true },
      }),
    ]);
    if (!now) continue;
    changes.push({ lift: label, from: before?.trainingMax ?? null, to: now.trainingMax });
  }
  return { cycleId: current.id, cycleNumber: current.number, changes };
}

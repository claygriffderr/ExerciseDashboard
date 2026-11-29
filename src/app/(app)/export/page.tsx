import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/db";
import { AI_PROMPT } from "@/lib/log/export";
import { CopyButton } from "./copy-button";

export const metadata: Metadata = { title: "Export" };

const SAMPLE = `{
  "date": "2026-11-16",
  "status": "completed",
  "title": "Squat day",
  "cycle": 2,
  "week": 1,
  "feeling": "Felt great!",
  "notes": "Slept well. Last set moved fast.",
  "exercises": [
    {
      "name": "Back squat",
      "section": "main",
      "sets": [
        { "set": 3, "planned": { "reps": 5, "weight": 195,
            "percentOfTrainingMax": 85, "asManyAsPossible": true },
          "done": { "weight": 195, "reps": 9 }, "completed": true }
      ]
    }
  ]
}`;

const inputClass =
  "mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

export default async function ExportPage() {
  const user = await requireUser();
  const [done, skipped, first] = await Promise.all([
    prisma.workout.count({ where: { userId: user.id, status: "COMPLETED" } }),
    prisma.workout.count({ where: { userId: user.id, status: "SKIPPED" } }),
    prisma.workout.findFirst({
      where: { userId: user.id, status: { in: ["COMPLETED", "SKIPPED"] }, performedDate: { not: null } },
      orderBy: { performedDate: "asc" },
      select: { performedDate: true },
    }),
  ]);

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Export your history</h1>
      <p className="mt-2 text-muted">
        Download every workout you&apos;ve finished or skipped as a JSON file: dates, planned and logged sets, how each session
        felt, and your notes. It&apos;s written to make sense on its own, so you can hand it to an AI assistant to look for
        patterns, or keep it as a backup.
      </p>

      <section className="mt-8 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-semibold text-ink">Download</h2>
        <p className="mt-1 text-sm text-muted">
          {done + skipped === 0
            ? "Nothing to export yet. Finish a workout first."
            : `${done} finished and ${skipped} skipped workouts so far${first?.performedDate ? `, since ${first.performedDate}` : ""}.`}{" "}
          Leave the dates empty to export everything.
        </p>
        <form action="/api/export" method="get" className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block text-sm">
            <span className="text-muted">From</span>
            <input type="date" name="from" className={inputClass} />
          </label>
          <label className="block text-sm">
            <span className="text-muted">To</span>
            <input type="date" name="to" className={inputClass} />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-accent px-5 py-2.5 font-semibold text-accent-ink shadow-sm hover:bg-accent-strong"
          >
            Download JSON
          </button>
        </form>
        <p className="mt-3 text-xs text-muted">
          The file includes your training data but not your name or email. Your notes are included as you wrote them.
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Asking an AI to review it</h2>
          <CopyButton text={AI_PROMPT} label="Copy prompt" />
        </div>
        <p className="mt-1 text-sm text-muted">
          The file carries these instructions itself, so you can attach it and say &quot;Follow instructionsForAI in the
          file.&quot; Or paste the full prompt with it. The AI compares your as-many-as-possible sets with your training
          maxes, reads your ratings and notes, and suggests a training max for each lift for your next cycle.
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-accent">Show the full prompt</summary>
          <blockquote className="mt-3 max-h-96 overflow-y-auto whitespace-pre-line rounded-lg border-l-4 border-accent bg-accent/5 p-3 text-sm leading-6 text-ink">
            {AI_PROMPT}
          </blockquote>
        </details>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-semibold text-ink">Using the AI&apos;s answer</h2>
        <p className="mt-1 text-sm text-muted">
          The app won&apos;t change anything on the AI&apos;s say-so. You decide, and enter the numbers yourself.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-ink">
          <li>The AI&apos;s reply ends with a short &quot;Numbers to enter&quot; list: one training max per lift.</li>
          <li>
            Open{" "}
            <Link href="/settings?step=weights" className="font-medium text-accent hover:underline">
              Settings, Training maxes
            </Link>
            , type the new number for each lift you want to change, then choose Review changes and Save changes.
          </li>
          <li>
            Workouts you haven&apos;t done yet are rebuilt with the new numbers, starting with your next one. Finished
            workouts stay as they were.
          </li>
        </ol>
        <p className="mt-3 text-sm text-muted">
          The best time is between cycles: the dashboard shows a reminder when a cycle ends. Not sure about a suggestion?
          Leave the numbers as they are. The app&apos;s own rule (a small raise each cycle, or a 10% drop after missed reps)
          is a safe default. Never test a one-rep max because an AI suggested it.
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-lg font-semibold text-ink">What a workout looks like in the file</h2>
        <p className="mt-1 text-sm text-muted">
          The file also has the AI instructions, your current plan, training max history, a summary of every
          as-many-as-possible set with an estimated max, and a short explanation of every field.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-background p-3 text-xs leading-5 text-ink">{SAMPLE}</pre>
      </section>
    </div>
  );
}

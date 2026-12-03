import { Suspense } from "react";

import { ApiStatus } from "@/components/api-status";
import { SessionStatus } from "@/components/session-status";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-semibold">DeutschAI</h1>
      <p className="mt-3 text-slate-700">
        German exam preparation for adults moving to Germany. This learner web app is in early
        development: no learning features are available yet.
      </p>

      <section className="mt-10 rounded border border-slate-200 p-4">
        <h2 className="text-lg font-semibold">System status</h2>
        <div className="mt-2">
          <Suspense fallback={<p>Checking the API…</p>}>
            <ApiStatus />
          </Suspense>
        </div>
      </section>

      <section className="mt-6 rounded border border-slate-200 p-4">
        <h2 className="text-lg font-semibold">Session</h2>
        <div className="mt-2">
          <Suspense fallback={<p>Checking your session…</p>}>
            <SessionStatus />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

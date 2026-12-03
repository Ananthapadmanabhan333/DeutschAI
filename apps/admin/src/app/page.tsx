import { Suspense } from "react";

import { ApiStatus } from "@/components/api-status";
import { SessionStatus } from "@/components/session-status";

export default function AdminHome() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-semibold">DeutschAI Admin</h1>
      <p className="mt-3 text-slate-700">
        Internal console for content, review and operations. Staff sign-in with multi-factor
        authentication and all admin tools are not built yet, so this app must not be deployed to a
        public address.
      </p>

      <section className="mt-10 rounded border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold">System status</h2>
        <div className="mt-2">
          <Suspense fallback={<p>Checking the API…</p>}>
            <ApiStatus />
          </Suspense>
        </div>
      </section>

      <section className="mt-6 rounded border border-slate-200 bg-white p-4">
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

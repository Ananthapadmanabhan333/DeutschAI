"use client";

import { useRouter } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { NewPasswordForm } from "@/components/auth/new-password-form";

export default function ResetPasswordPage() {
  const router = useRouter();
  return (
    <AuthCard title="Choose a new password" description="You'll use it the next time you sign in.">
      <NewPasswordForm onDone={() => router.replace("/dashboard")} />
    </AuthCard>
  );
}

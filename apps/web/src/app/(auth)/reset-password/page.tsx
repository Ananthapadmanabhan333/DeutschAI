"use client";

import { useRouter } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { NewPasswordForm } from "@/components/auth/new-password-form";

export default function ResetPasswordPage() {
  const router = useRouter();
  return (
    <AuthCard
      eyebrow="Security"
      title="Choose a new password"
      description="You'll use this password the next time you sign in."
    >
      <NewPasswordForm onDone={() => router.replace("/dashboard")} />
    </AuthCard>
  );
}

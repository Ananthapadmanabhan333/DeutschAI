"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  BellIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  TargetIcon,
  UserRoundIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { DeleteAccount } from "@/components/account/delete-account";
import { MotionSoundSettings } from "@/components/account/motion-sound-settings";
import { PageSkeleton } from "@/components/app-shell/app-shell";
import { StudioHeader } from "@/components/app-shell/studio-header";
import { SignOutButton, useSignOut } from "@/components/app-shell/sign-out-button";
import { useAuthUser } from "@/components/app-shell/use-auth-user";
import { NewPasswordForm } from "@/components/auth/new-password-form";
import { ConsentSetting } from "@/components/analytics/consent";
import { ReminderSettingsForm } from "@/components/motivation/reminder-settings";
import { ChoiceCard } from "@/components/profile/choice-card";
import {
  ExamFields,
  LevelFields,
  PreferenceFields,
  RouteField,
} from "@/components/profile/profile-fields";
import { fromProfile, profileSchema, toProfileInput, type ProfileValues } from "@deutschai/domain";
import { errorMessage } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { useMounted } from "@deutschai/ui/theme-toggle";
import { Button } from "@deutschai/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@deutschai/ui/dialog";
import { Form } from "@deutschai/ui/form";
import { RadioGroup } from "@deutschai/ui/radio-group";
import { useMe, useSaveProfile, type Profile } from "@/lib/api/queries";

function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 rounded-3xl border bg-card p-6 shadow-card sm:p-8"
    >
      <div className="mb-6 space-y-1">
        <h2 id={`${id}-title`} className="text-2xl font-semibold">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { data: me } = useMe();
  if (!me?.profile) return <PageSkeleton />;
  return (
    <>
      <StudioHeader
        icon={SettingsIcon}
        title="Settings"
        description="Manage your account and learning preferences."
      />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
        <SettingsMenu />
        <div className="min-w-0 space-y-6">
          <ProfileCard profile={me.profile} />
          <SettingsSection
            id="goal"
            title="Goal and level"
            description="Changing your route doesn't delete any progress."
          >
            <ProfileForm profile={me.profile} />
          </SettingsSection>
          <SettingsSection
            id="reminders"
            title="Reminders"
            description="When DeutschAI may remind you to practise. Exam countdowns come within the same limit."
          >
            <ReminderSettingsForm />
          </SettingsSection>
          <SettingsSection
            id="appearance"
            title="Appearance"
            description="Dark mode follows your device unless you choose otherwise."
          >
            <AppearanceField />
          </SettingsSection>
          <SettingsSection
            id="motion"
            title="Motion and sound"
            description="How much 3D to draw on this device, and whether to play sounds."
          >
            <MotionSoundSettings />
          </SettingsSection>
          <SettingsSection
            id="usage"
            title="Help improve DeutschAI"
            description="Whether DeutschAI may record which parts of the app you use."
          >
            <ConsentSetting />
          </SettingsSection>
          <SettingsSection id="account" title="Account">
            <AccountSection />
          </SettingsSection>
        </div>
      </div>
    </>
  );
}

const SECTIONS = [
  { id: "goal", label: "Goal and level", icon: TargetIcon },
  { id: "reminders", label: "Reminders", icon: BellIcon },
  { id: "appearance", label: "Appearance", icon: PaletteIcon },
  { id: "motion", label: "Motion and sound", icon: SparklesIcon },
  { id: "usage", label: "Privacy", icon: ShieldCheckIcon },
  { id: "account", label: "Account", icon: UserRoundIcon },
];

/** Links to the sections of the page; a row on phones, a column beside them on large screens. */
function SettingsMenu() {
  return (
    <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-24">
      <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
        {SECTIONS.map((section) => (
          <li key={section.id} className="shrink-0">
            <a
              href={`#${section.id}`}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <section.icon className="size-4" aria-hidden />
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Who is signed in: initials, name, email and the goal in one line. */
function ProfileCard({ profile }: { profile: Profile }) {
  const { data: user } = useAuthUser();
  const name = profile.display_name || user?.email?.split("@")[0] || "You";
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <section
      aria-label="Your profile"
      className="flex flex-wrap items-center gap-5 rounded-3xl border bg-card p-6 shadow-card"
    >
      <span
        className="grid size-16 shrink-0 place-items-center rounded-full bg-sidebar font-heading text-2xl font-semibold text-sidebar-foreground"
        aria-hidden
      >
        {initials}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-heading text-2xl font-semibold">{name}</p>
        <p className="truncate text-sm text-muted-foreground">{user?.email ?? "…"}</p>
        {profile.target_level && (
          <p className="mt-1 text-sm">
            Working towards <span className="font-medium">{profile.target_level}</span>
            {profile.current_level ? ` from ${profile.current_level}` : ""}
          </p>
        )}
      </div>
      <Button asChild variant="outline" className="rounded-full">
        <a href="#goal">Edit profile</a>
      </Button>
    </section>
  );
}

function ProfileForm({ profile }: { profile: Profile }) {
  const save = useSaveProfile();
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: fromProfile(profile),
  });
  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-10"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            const saved = await save.mutateAsync(toProfileInput(values, profile));
            form.reset(fromProfile(saved));
            toast.success("Changes saved");
          } catch (e) {
            toast.error(errorMessage(e));
          }
        })}
      >
        <RouteField />
        <LevelFields />
        <ExamFields />
        <PreferenceFields />
        <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
          {save.isPending && <Spinner label="Saving" />}
          Save changes
        </Button>
      </form>
    </Form>
  );
}

function AppearanceField() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const options = [
    { value: "light", label: "Light", icon: SunIcon },
    { value: "dark", label: "Dark", icon: MoonIcon },
    { value: "system", label: "Match device", icon: MonitorIcon },
  ];
  return (
    <RadioGroup
      aria-label="Appearance"
      value={mounted ? theme : undefined}
      onValueChange={setTheme}
      className="grid max-w-lg grid-cols-1 gap-2 sm:grid-cols-3"
    >
      {options.map((option) => (
        <ChoiceCard
          key={option.value}
          id={`theme-${option.value}`}
          value={option.value}
          title={option.label}
          selected={mounted && theme === option.value}
        />
      ))}
    </RadioGroup>
  );
}

function AccountSection() {
  const { data: user } = useAuthUser();
  const { signOut, pending } = useSignOut();
  const [confirmOpen, setConfirmOpen] = useState(false);
  return (
    <div className="space-y-10">
      <dl>
        <dt className="text-sm text-muted-foreground">Email</dt>
        <dd className="font-medium">{user?.email ?? "…"}</dd>
      </dl>
      <div className="max-w-sm">
        <h3 className="mb-4 font-semibold">Change password</h3>
        <NewPasswordForm submitLabel="Change password" />
      </div>
      <div className="flex flex-wrap gap-3">
        <SignOutButton variant="outline" />
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost">Sign out of all devices</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sign out of all devices?</DialogTitle>
              <DialogDescription>
                You&apos;ll be signed out here and on every phone and browser where you use
                DeutschAI. Your progress is kept.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={() => void signOut("global")}
              >
                {pending && <Spinner label="Signing out" />}
                Sign out everywhere
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <div className="max-w-lg space-y-3 border-t pt-8">
        <h3 className="font-semibold">Delete account</h3>
        <p className="text-sm text-muted-foreground">
          Deletes your account and everything DeutschAI keeps about you. It can&apos;t be undone.
        </p>
        <DeleteAccount />
      </div>
    </div>
  );
}

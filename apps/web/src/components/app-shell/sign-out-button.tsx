"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOutIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, type ComponentProps } from "react";
import { toast } from "sonner";

import { Button } from "@deutschai/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/** Signs out, clears cached data and returns to the sign-in page. */
export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const signOut = useCallback(
    async (scope: "local" | "global" = "local") => {
      setPending(true);
      const { error } = (await createSupabaseBrowserClient()?.auth.signOut({ scope })) ?? {
        error: null,
      };
      setPending(false);
      if (error) {
        toast.error("Couldn't sign out. Check your connection and try again.");
        return;
      }
      queryClient.clear();
      router.replace("/sign-in");
      router.refresh();
    },
    [queryClient, router],
  );
  return { signOut, pending };
}

export function SignOutButton(props: Omit<ComponentProps<typeof Button>, "onClick">) {
  const { signOut, pending } = useSignOut();
  return (
    <Button {...props} onClick={() => void signOut()} disabled={pending}>
      <LogOutIcon aria-hidden />
      Sign out
    </Button>
  );
}

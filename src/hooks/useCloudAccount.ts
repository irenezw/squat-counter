import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "../lib/cloudStore";
import { cloudConfigured } from "../lib/supabaseConfig";

export interface CloudUser {
  id: string;
  email: string;
}

export interface CloudAccountApi {
  /** False when the Supabase project isn't filled in: hide every sync feature. */
  configured: boolean;
  /** True once the saved session (if any) has been checked. */
  ready: boolean;
  user: CloudUser | null;
  /**
   * Emails a sign-in link that comes back to this page; the session lands via
   * onAuthStateChange after the redirect. Resolves to an error message, or null.
   */
  sendLink(email: string): Promise<string | null>;
  signOut(): void;
}

const toUser = (u: { id: string; email?: string } | null | undefined): CloudUser | null =>
  u ? { id: u.id, email: u.email ?? "" } : null;

/** Email-code sign-in to the Supabase project; the session is kept by supabase-js. */
export function useCloudAccount(): CloudAccountApi {
  const [user, setUser] = useState<CloudUser | null>(null);
  const [ready, setReady] = useState(!cloudConfigured);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let gone = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (gone) return;
      setUser(toUser(data.session?.user));
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!gone) setUser(toUser(session?.user));
    });
    return () => {
      gone = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const sendLink = useCallback(async (email: string): Promise<string | null> => {
    const supabase = getSupabase();
    if (!supabase) return "Sync isn't set up.";
    const { error } = await supabase.auth.signInWithOtp({
      email,
      // Back to this exact page; the address must be in the project's redirect allow list.
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + window.location.pathname },
    });
    return error ? error.message : null;
  }, []);

  const signOut = useCallback((): void => {
    void getSupabase()?.auth.signOut();
  }, []);

  return { configured: cloudConfigured, ready, user, sendLink, signOut };
}

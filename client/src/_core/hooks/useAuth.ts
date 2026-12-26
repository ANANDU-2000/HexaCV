import { signOut } from "firebase/auth";
import { useCallback } from "react";
import { getFirebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";

/**
 * Who is signed in, as the server sees it. main.tsx refetches this whenever
 * the Firebase session changes.
 */
export function useAuth() {
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (auth) await signOut(auth);
    // A full load drops every cached record of the previous account.
    window.location.href = "/";
  }, []);

  const user = meQuery.data ?? null;

  return {
    user,
    loading: meQuery.isLoading,
    error: meQuery.error,
    isAuthenticated: Boolean(user),
    refresh: () => meQuery.refetch(),
    logout,
  };
}

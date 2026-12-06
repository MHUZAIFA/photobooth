"use client";

import { SignInButton, useAuth, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import { markSelectionForRestore } from "./booth/selection";


interface AccountState {
  /** Accounts are configured on this site. */
  enabled: boolean;
  signedIn: boolean;
  loaded: boolean;
}

const AccountContext = createContext<AccountState>({ enabled: false, signedIn: false, loaded: true });

export function useAccount() {
  return useContext(AccountContext);
}

/** Only rendered inside <ClerkProvider>, so Clerk's hooks are safe here. */
export function ClerkAccountBridge({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();
  return (
    <AccountContext.Provider value={{ enabled: true, signedIn: Boolean(isSignedIn), loaded: isLoaded }}>{children}</AccountContext.Provider>
  );
}

export function AccountButtons() {
  const a = useAccount();
  if (!a.enabled || !a.loaded) return null;
  if (a.signedIn) {
    return (
      <span className="account">
        <Link href="/album" className="nav-link">
          My album
        </Link>
        <UserButton />
      </span>
    );
  }
  return (
    <SignInButton mode="modal">
      <button type="button" className="btn btn-small btn-ghost">
        Sign in
      </button>
    </SignInButton>
  );
}

/** A small prompt that invites guests to sign in to keep things. Hidden when accounts are off. */
export function SignInToKeep({ children }: { children?: React.ReactNode }) {
  const a = useAccount();
  if (!a.enabled || !a.loaded || a.signedIn) return null;
  return (
    <SignInButton mode="modal">
      <button type="button" className="btn btn-small">
        {children ?? "Sign in to keep it forever"}
      </button>
    </SignInButton>
  );
}

/**
 * After signing out, keep the strip choices for next time, then reload the home page
 * so no photos from the signed-in session stay in memory on a shared device.
 */
export function SignedOutReset() {
  const signedOut = useSearchParams().has("signedout");
  useEffect(() => {
    if (!signedOut) return;
    markSelectionForRestore();
    window.location.replace("/");
  }, [signedOut]);
  return null;
}

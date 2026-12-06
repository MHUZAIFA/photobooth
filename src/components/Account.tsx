"use client";

import { SignInButton, useAuth, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import { markSelectionForRestore } from "./booth/selection";
import { Icon } from "./Icon";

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

/** Last tab of the phone tab bar for Pro members or signed-in people: their avatar, or a way in. */
export function AccountTab({ current }: { current: boolean }) {
  const a = useAccount();
  if (a.enabled && a.loaded && a.signedIn) {
    return (
      <span className="tab-account" aria-current={current ? "page" : undefined}>
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link label="My album" labelIcon={<Icon name="gallery" size={16} />} href="/album" />
            <UserButton.Link label="Pro" labelIcon={<Icon name="star" size={16} />} href="/pro" />
          </UserButton.MenuItems>
        </UserButton>
        <span>You</span>
      </span>
    );
  }
  if (a.enabled && a.loaded) {
    return (
      <SignInButton mode="modal">
        <button type="button" className="tab-account">
          <Icon name="user" size={22} />
          <span>Sign in</span>
        </button>
      </SignInButton>
    );
  }
  return (
    <Link href="/pro" className="tab-account" aria-current={current ? "page" : undefined}>
      <Icon name="user" size={22} />
      <span>You</span>
    </Link>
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

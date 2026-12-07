"use client";

import { SignInButton, useAuth, useClerk, UserButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { markSelectionForRestore } from "./booth/selection";
import { Icon } from "./Icon";
import { Skeleton } from "./Skeleton";
import { ThemeOptions } from "./ThemeSwitcher";
import { haptic } from "@/lib/client/feel";
import { offerInstall, useInstallWay } from "@/lib/client/install";

interface AccountState {
  /** Accounts are configured on this site. */
  enabled: boolean;
  signedIn: boolean;
  loaded: boolean;
  email: string | null;
}

const AccountContext = createContext<AccountState>({ enabled: false, signedIn: false, loaded: true, email: null });

export function useAccount() {
  return useContext(AccountContext);
}

/** Only rendered inside <ClerkProvider>, so Clerk's hooks are safe here. */
export function ClerkAccountBridge({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  return <AccountContext.Provider value={{ enabled: true, signedIn: Boolean(isSignedIn), loaded: isLoaded, email }}>{children}</AccountContext.Provider>;
}

/** "My album" sits with the page links, so the profile picture can stay at the far right. */
export function AlbumLink() {
  const a = useAccount();
  if (!a.enabled || !a.loaded || !a.signedIn) return null;
  return (
    <Link href="/album" className="nav-link">
      My album
    </Link>
  );
}

export function AccountButtons() {
  const a = useAccount();
  if (!a.enabled) return null;
  if (!a.loaded) return <Skeleton width={72} height={32} className="skeleton-pill" />;
  if (a.signedIn) {
    return (
      <span className="account">
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link label="Your data" labelIcon={<Icon name="user" size={16} />} href="/my-data" />
          </UserButton.MenuItems>
        </UserButton>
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

/** The signed-in person's photo, or their initial. */
function ClerkAvatar() {
  const { user } = useUser();
  if (!user) return <Icon name="user" size={22} />;
  return user.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- Clerk-hosted avatar
    <img className="tab-avatar" src={user.imageUrl} alt="" width={26} height={26} />
  ) : (
    <span className="tab-avatar" aria-hidden="true">
      {(user.firstName ?? user.username ?? "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

function SignedInMenu({ onClose }: { onClose: () => void }) {
  const { user } = useUser();
  const clerk = useClerk();
  const name = user?.fullName || user?.username || "Your account";
  const email = user?.primaryEmailAddress?.emailAddress;
  return (
    <>
      <div className="account-who">
        <ClerkAvatar />
        <div>
          <strong>{name}</strong>
          {email && <span className="status">{email}</span>}
        </div>
      </div>
      <nav className="account-links" aria-label="Your account">
        <Link href="/album" onClick={onClose}>
          <Icon name="gallery" size={20} />
          My album
        </Link>
        <Link href="/gallery/mine" onClick={onClose}>
          <Icon name="image" size={20} />
          My gallery strips
        </Link>
        <Link href="/my-data" onClick={onClose}>
          <Icon name="bookmark" size={20} />
          Your data
        </Link>
        <button
          type="button"
          onClick={() => {
            onClose();
            clerk.openUserProfile();
          }}
        >
          <Icon name="user" size={20} />
          Manage account
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            void clerk.signOut();
          }}
        >
          <Icon name="signOut" size={20} />
          Sign out
        </button>
      </nav>
    </>
  );
}

/** Account options for phones, in a sheet that rises just above the tab bar. */
function AccountSheet({ onClose }: { onClose: () => void }) {
  const a = useAccount();
  const installWay = useInstallWay();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button, a, input")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose]);

  return createPortal(
    <>
      <div className="account-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={ref} id="account-sheet" className="account-sheet" role="dialog" aria-labelledby="account-sheet-title">
        <div className="account-sheet-head">
          <h2 id="account-sheet-title">{a.enabled && a.signedIn ? "Your account" : "Account"}</h2>
          <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {a.enabled && a.signedIn && <SignedInMenu onClose={onClose} />}
        <ThemeOptions name="sheet-theme" />
        {installWay && (
          <button
            type="button"
            className="btn account-install"
            onClick={() => {
              onClose();
              offerInstall(true);
            }}
          >
            <Icon name="phone" size={18} />
            Add to home screen
          </button>
        )}
        {a.enabled && !a.signedIn && (
          <div className="account-signin">
            <p className="status">Sign in to keep your strips forever and find them on any device.</p>
            <SignInButton mode="modal">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Sign in
              </button>
            </SignInButton>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}

/** Last tab of the phone tab bar: their photo when signed in, otherwise a person icon. Opens the account sheet. */
export function AccountTab() {
  const a = useAccount();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    // Leaving the page closes the sheet.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  const signedIn = a.enabled && a.loaded && a.signedIn;
  return (
    <>
      <button
        type="button"
        className="tab-account"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          haptic("tap");
          setOpen((o) => !o);
        }}
      >
        {a.enabled && !a.loaded ? (
          <>
            <Skeleton width={22} height={22} radius="50%" />
            <span className="visually-hidden">Account</span>
            <Skeleton width={34} height={8} />
          </>
        ) : (
          <>
            {signedIn ? <ClerkAvatar /> : <Icon name="user" size={22} active={open} />}
            <span>{signedIn ? "You" : "Account"}</span>
          </>
        )}
      </button>
      {open && <AccountSheet onClose={close} />}
    </>
  );
}

/** A small prompt that invites guests to sign in to keep things. Hidden when accounts are off. */
/** A button that signs the person out after running `before`. Renders nothing when nobody is signed in. */
export function SignOutButton({
  className,
  before,
  after,
  children,
}: {
  className?: string;
  before?: () => Promise<void>;
  after?: () => Promise<void> | void;
  children: React.ReactNode;
}) {
  const a = useAccount();
  if (!a.enabled || !a.loaded || !a.signedIn) return null;
  return (
    <SignOutInner className={className} before={before} after={after}>
      {children}
    </SignOutInner>
  );
}

function SignOutInner({
  className,
  before,
  after,
  children,
}: {
  className?: string;
  before?: () => Promise<void>;
  after?: () => Promise<void> | void;
  children: React.ReactNode;
}) {
  const clerk = useClerk();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await before?.();
          await clerk.signOut();
          await after?.();
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
    </button>
  );
}

export function SignInToKeep({
  children,
  className = "btn btn-small",
  onBeforeSignIn,
}: {
  children?: React.ReactNode;
  className?: string;
  /** Runs before sign-in opens; sign-in waits for it. */
  onBeforeSignIn?: () => Promise<void>;
}) {
  const a = useAccount();
  if (!a.enabled || !a.loaded || a.signedIn) return null;
  return (
    <SignInButton mode="modal">
      <button type="button" className={className} onClick={onBeforeSignIn}>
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

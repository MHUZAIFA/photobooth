"use client";

import { useClerk } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { myDataApi, type MyData } from "@/lib/client/api";
import { SignInToKeep, useAccount } from "./Account";
import { Icon } from "./Icon";
import { usePro, useToast } from "./Providers";
import { Loading, Skeleton, SkeletonButton, SkeletonLines } from "./Skeleton";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function YourData() {
  const account = useAccount();
  const [data, setData] = useState<MyData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!account.signedIn) return;
    myDataApi
      .get()
      .then(setData)
      .catch(() => setFailed(true));
  }, [account.signedIn]);

  if (!account.enabled) return <p className="note">Accounts aren&apos;t switched on for this site, so there&apos;s no account data to show.</p>;
  if (!account.loaded) return <DataSkeleton />;
  if (!account.signedIn)
    return (
      <div className="my-data">
        <p>Sign in to see what we keep for your account, or to delete it.</p>
        <SignInToKeep>Sign in</SignInToKeep>
      </div>
    );
  if (failed) return <p className="note">Your data couldn&apos;t load. Please refresh.</p>;
  if (!data) return <DataSkeleton />;
  return <DataSummary data={data} onDeleted={() => setData({ strips: 0, devices: 0, pro: null, code: null })} />;
}

function DataSkeleton() {
  return (
    <Loading label="Looking up your data…" className="my-data">
      <section aria-hidden="true">
        <h2>
          <Skeleton width={160} className="skeleton-text" />
        </h2>
        <ul className="my-data-list">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i}>
              <Skeleton width={20} height={20} radius={6} />
              <div>
                <strong>
                  <Skeleton width={120} className="skeleton-text" />
                </strong>
                <span>
                  <SkeletonLines lines={i === 4 ? 2 : 1} last="70%" />
                </span>
              </div>
            </li>
          ))}
        </ul>
        <SkeletonButton className="btn btn-small" width={130} />
      </section>
      <section className="my-data-delete" aria-hidden="true">
        <h2>
          <Skeleton width={170} className="skeleton-text" />
        </h2>
        <p>
          <SkeletonLines lines={3} last="40%" />
        </p>
        <SkeletonButton className="btn btn-danger" width={170} />
      </section>
    </Loading>
  );
}

function DataSummary({ data, onDeleted }: { data: MyData; onDeleted: () => void }) {
  const clerk = useClerk();
  const toast = useToast();
  const { refresh } = usePro();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const nothing = data.strips === 0 && data.devices === 0 && data.pro === null;

  async function remove() {
    setBusy(true);
    try {
      const r = await myDataApi.remove();
      onDeleted();
      setConfirming(false);
      await refresh();
      toast(
        r.strips ? `Deleted. ${plural(r.strips, "strip", "strips")} and everything else we kept are gone.` : "Deleted. Nothing is kept for your account now.",
        "success",
      );
    } catch {
      toast("Couldn't delete your data. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast("Restore code copied.", "success");
    } catch {
      toast("Couldn't copy. Select the code and copy it instead.", "error");
    }
  }

  return (
    <div className="my-data">
      <section aria-labelledby="kept-title">
        <h2 id="kept-title">What we keep</h2>
        <ul className="my-data-list">
          <li>
            <Icon name="gallery" size={20} />
            <div>
              <strong>Your album</strong>
              <span>{data.strips ? `${plural(data.strips, "strip", "strips")}, with their captions and dates.` : "No strips saved."}</span>
            </div>
          </li>
          <li>
            <Icon name="bell" size={20} />
            <div>
              <strong>Notifications</strong>
              <span>
                {data.devices
                  ? `${plural(data.devices, "device", "devices")} allowed to get alerts from your booths.`
                  : "No devices set up for alerts. Booth emails go to the address on your sign-in."}
              </span>
            </div>
          </li>
          <li>
            <Icon name="star" size={20} />
            <div>
              <strong>Pro</strong>
              <span>
                {data.pro === "own"
                  ? "Linked to this account, so it works wherever you sign in."
                  : data.pro === "shared"
                    ? "Shared with you by someone who bought it."
                    : "Not linked to this account."}
              </span>
            </div>
          </li>
          <li>
            <Icon name="user" size={20} />
            <div>
              <strong>Your sign-in</strong>
              <span>Your name, email and password are kept by Clerk, our sign-in provider.</span>
            </div>
          </li>
          <li>
            <Icon name="bookmark" size={20} />
            <div>
              <strong>Records log</strong>
              <span>
                Your email with a note of important actions, like payments, Pro changes and strips saved or deleted. Kept 1 to 7 years depending on the action,
                as audits and accounting need, so deleting your data doesn&apos;t remove it.
              </span>
            </div>
          </li>
        </ul>
        <button type="button" className="btn btn-small" onClick={() => clerk.openUserProfile()}>
          Manage sign-in
        </button>
      </section>

      <section aria-labelledby="delete-title" className="my-data-delete">
        <h2 id="delete-title">Delete my data</h2>
        <p>
          This deletes every strip in your album, the devices set up for alerts, and the link between your account and Pro. Shared booths and guest copies
          already delete themselves within a day. Deleting your sign-in from Manage sign-in does all of this too. Payment records and our log of important
          actions, which includes your email, stay for the time the law asks.
        </p>
        {data.code && (
          <div className="my-data-code">
            <p>Pro doesn&apos;t disappear: keep this restore code and enter it on the Pro page to turn Pro back on, on any device.</p>
            <span className="my-data-code-row">
              <code>{data.code}</code>
              <button type="button" className="btn btn-small" onClick={() => copyCode(data.code!)}>
                Copy code
              </button>
            </span>
          </div>
        )}
        {data.pro === "shared" && <p>Pro that was shared with you will be removed, and can&apos;t be shared with you again.</p>}
        {confirming ? (
          <div className="my-data-confirm" role="alert">
            <p>
              <strong>Delete everything for good?</strong> This can&apos;t be undone.
            </p>
            <span className="btn-row">
              <button type="button" className="btn btn-small" onClick={() => setConfirming(false)} disabled={busy}>
                Keep my data
              </button>
              <button type="button" className="btn btn-small btn-danger" onClick={remove} disabled={busy}>
                {busy ? "Deleting…" : "Delete everything"}
              </button>
            </span>
          </div>
        ) : (
          <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)} disabled={nothing}>
            <Icon name="trash" size={18} />
            Delete my data
          </button>
        )}
        {nothing && <p className="status">There&apos;s nothing to delete right now.</p>}
      </section>
    </div>
  );
}

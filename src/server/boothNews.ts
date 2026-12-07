import { audit, emailOf, userRef } from "./audit";
import "server-only";
import type { Role } from "@/lib/layouts";
import { licenseForUser, shareLicense } from "./license";
import type { Message, Sender } from "./notify";
import { boothHasPro, halfDone, loadSession, markProShared, otherRole, SESSION_TTL_SECONDS, type Deps, type SessionContext } from "./sessions";

export const readyPath = (id: string) => `/s/${id}?step=finish`;
export const photosPath = (id: string) => `/s/${id}?step=photos`;

/** Each piece of news goes out once per booth, even if several requests notice it at the same moment. */
const once = (d: Deps, id: string, event: string) => d.kv.set(`sbs:sess:${id}:n:${event}`, "1", { nx: true, ttlSeconds: SESSION_TTL_SECONDS });

export const messages = {
  joined: (id: string): Message => ({
    title: "Your person joined your booth",
    body: "They opened your link and are adding their photos now.",
    path: photosPath(id),
    action: "Open the booth",
  }),
  partnerDone: (id: string, them: Role): Message => ({
    title: them === "b" ? "Your person added their photos" : "Your person finished their half",
    body: "Add yours to finish the strip. The booth closes 24 hours after it started.",
    path: photosPath(id),
    action: "Add your photos",
  }),
  ready: (id: string): Message => ({
    title: "Your strip is ready",
    body: "You both added your photos. Download your strip before the booth closes, 24 hours after it started.",
    path: readyPath(id),
    action: "Download your strip",
  }),
  proGift: (): Message => ({
    title: "You've got Pro",
    body: "Your person shared their Pro with you. Every layout, frame and font is yours now, on any device you sign in on.",
    path: "/booth",
    action: "Try it now",
  }),
};

/** Tells the person who started the booth that their link was opened. */
export async function announceJoined(d: Deps, ctx: SessionContext, send: Sender) {
  if (!ctx.joined || ctx.role !== "b") return;
  if (await once(d, ctx.meta.id, "joined")) await send([ctx.meta.users?.a], messages.joined(ctx.meta.id));
}

/** After an upload: tell the other person when this half is complete, and both when the strip is. */
export async function announceProgress(d: Deps, id: string, actor: Role, send: Sender) {
  const s = await loadSession(d, id);
  if (!s) return;
  const users = s.meta.users ?? {};
  const mine = halfDone(s.meta, s.slots, actor);
  const theirs = halfDone(s.meta, s.slots, otherRole(actor));
  if (mine && theirs) {
    if (await once(d, id, "ready")) await send([users.a, users.b], messages.ready(id));
    return;
  }
  if (mine && (await once(d, id, `${actor}-done`))) await send([users[otherRole(actor)]], messages.partnerDone(id, actor));
}

/**
 * When one person has Pro, the other gets it too: each purchase can be shared with one account, once.
 * Gifted Pro can't be passed on again.
 */
export async function sharePro(d: Deps, ctx: SessionContext, send: Sender) {
  const users = ctx.meta.users;
  if (ctx.meta.proShared || !boothHasPro(ctx.meta) || !users?.a || !users.b) return;
  const [la, lb] = await Promise.all([licenseForUser(d.kv, users.a), licenseForUser(d.kv, users.b)]);
  const pairs: [typeof la, string][] = [
    [la, users.b],
    [lb, users.a],
  ];
  for (const [giver, to] of pairs) {
    const receiverHasPro = to === users.a ? la : lb;
    if (!giver || giver.gifted || receiverHasPro) continue;
    if ((await shareLicense(d.kv, giver.code, to)) === "gifted") {
      const from = to === users.a ? users.b : users.a;
      await audit(d.kv, {
        category: "account",
        action: "pro.shared",
        user: from,
        target: userRef(to),
        detail: { licence: giver.checkoutSessionId, toEmail: await emailOf(d.kv, to) },
      });
      await send([to], messages.proGift());
    }
  }
  await markProShared(d, ctx);
}

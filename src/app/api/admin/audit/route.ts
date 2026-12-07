import { audit, AUDIT_CATEGORIES, readAudit, userRef, type AuditCategory, type AuditEvent } from "@/server/audit";
import { requireAdmin } from "@/server/auth";
import { handle, json } from "@/server/http";
import { getKV } from "@/server/kv";

const SYSTEM_ACTORS = new Set(["guest", "admin", "stripe", "clerk"]);

const csvCell = (v: unknown) => {
  const s = v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function toCsv(events: AuditEvent[]) {
  const rows = events.map((e) =>
    [new Date(e.at).toISOString(), e.category, e.action, e.actor, e.email ?? "", e.target ?? "", e.detail ?? ""].map(csvCell).join(","),
  );
  return ["time,category,action,actor,email,target,detail", ...rows].join("\n");
}

/** Read the audit log. ?category=payment&days=30&user=<email, Clerk user id or u_ reference>&format=csv */
export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  const params = new URL(req.url).searchParams;
  const category = params.get("category");
  const categories = AUDIT_CATEGORIES.includes(category as AuditCategory) ? [category as AuditCategory] : undefined;
  const days = Number(params.get("days")) || 7;
  const user = params.get("user")?.trim() || null;
  const email = user?.includes("@") ? user : undefined;
  const actor = user && !email ? (user.startsWith("u_") || SYSTEM_ACTORS.has(user) ? user : userRef(user)) : undefined;
  const csv = params.get("format") === "csv";
  const kv = getKV();
  const items = await readAudit(kv, { categories, days, actor, email, limit: csv ? 1000 : 300 });
  await audit(kv, {
    category: "admin",
    action: csv ? "audit.exported" : "audit.viewed",
    actor: "admin",
    detail: { category: category ?? "all", days, user: actor ?? email ?? null },
  });
  if (csv) {
    return new Response(toCsv(items), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="audit-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  }
  return json({ items, actor: actor ?? null });
});

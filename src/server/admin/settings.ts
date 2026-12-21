import "server-only";
import { and, asc, count, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { appUsers, auditLog, branches, contractTemplates, portals, settings } from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { requireRole } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { bookingSettingsSchema, getBookingSettings } from "@/server/booking/slots";
import { amlSettingsSchema, getAmlSettings } from "./aml";
import { ConstraintError } from "./properties";

const adminOnly = (u: SessionUser) => requireRole(u, "admin");

export const agencySchema = z.object({
  name: z.string().trim().min(2, "Zadejte název.").max(120),
  ico: z.string().trim().regex(/^\d{8}$/, "IČO má 8 číslic."),
  email: z.email("Zadejte e-mail."),
  demo: z.boolean().default(true),
  insurer: z.string().trim().max(160).default(""),
  tradeLicense: z.string().trim().max(160).default(""),
});

export async function getSettingsOverview(db: AppDb, user: SessionUser) {
  adminOnly(user);
  const [agencyRow] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "agency"));
  const agency = agencySchema.partial().safeParse(agencyRow?.value ?? {});
  const [aml, booking, users, branchRows, portalRows, templates] = await Promise.all([
    getAmlSettings(db),
    getBookingSettings(db),
    db.select().from(appUsers).orderBy(asc(appUsers.lastName)),
    db.select().from(branches).orderBy(asc(branches.name)),
    db.select().from(portals).orderBy(asc(portals.name)),
    db.select({ id: contractTemplates.id, code: contractTemplates.code, version: contractTemplates.version, name: contractTemplates.name,
      isActive: contractTemplates.isActive, legalReviewedAt: contractTemplates.legalReviewedAt })
      .from(contractTemplates).orderBy(asc(contractTemplates.code), desc(contractTemplates.version)),
  ]);
  return { agency: agency.success ? agency.data : {}, aml, booking, users, branches: branchRows, portals: portalRows, templates };
}

async function saveSetting(db: AppDb, user: SessionUser, key: string, value: Record<string, unknown>) {
  const [before] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  await writeAudit(db, { userId: user.id, action: "settings.update", entity: "settings", diff: { key, from: before?.value ?? null, to: value } });
}

export async function saveAgency(db: AppDb, user: SessionUser, input: z.infer<typeof agencySchema>) {
  adminOnly(user);
  await saveSetting(db, user, "agency", agencySchema.parse(input));
}

export async function saveAml(db: AppDb, user: SessionUser, input: z.infer<typeof amlSettingsSchema>) {
  adminOnly(user);
  await saveSetting(db, user, "aml", amlSettingsSchema.parse(input));
}

export async function saveBooking(db: AppDb, user: SessionUser, input: z.infer<typeof bookingSettingsSchema>) {
  adminOnly(user);
  const v = bookingSettingsSchema.parse(input);
  if (v.toHour <= v.fromHour) throw new z.ZodError([{ code: "custom", path: ["toHour"], message: "Konec musí být po začátku.", input: v.toHour }]);
  if (!v.days.length) throw new z.ZodError([{ code: "custom", path: ["days"], message: "Vyberte aspoň jeden den.", input: v.days }]);
  await saveSetting(db, user, "booking", v);
}

// ── Uživatelé ────────────────────────────────────────────────────────────────
export const ROLES = ["admin", "broker", "assistant"] as const;
export const roleLabel: Record<string, string> = { admin: "Administrátor", broker: "Makléř", assistant: "Asistentka" };

async function assertNotLastAdmin(db: AppDb, userId: string) {
  const [{ n }] = await db.select({ n: count() }).from(appUsers).where(and(eq(appUsers.role, "admin"), eq(appUsers.active, true)));
  const [u] = await db.select({ role: appUsers.role, active: appUsers.active }).from(appUsers).where(eq(appUsers.id, userId));
  if (u?.role === "admin" && u.active && (n ?? 0) <= 1) throw new ConstraintError("Musí zůstat aspoň jeden aktivní administrátor.");
}

export async function setUserRole(db: AppDb, user: SessionUser, userId: string, role: (typeof ROLES)[number]) {
  adminOnly(user);
  if (userId === user.id) throw new ForbiddenError("Vlastní roli měnit nemůžete.");
  z.enum(ROLES).parse(role);
  const [u] = await db.select({ role: appUsers.role }).from(appUsers).where(eq(appUsers.id, userId));
  if (!u) throw new NotFoundError("Uživatel neexistuje.");
  if (u.role === role) return;
  if (role !== "admin") await assertNotLastAdmin(db, userId);
  await db.update(appUsers).set({ role }).where(eq(appUsers.id, userId));
  await writeAudit(db, { userId: user.id, action: "user.role", entity: "app_users", entityId: userId, diff: { role: { from: u.role, to: role } } });
}

export async function setUserActive(db: AppDb, user: SessionUser, userId: string, active: boolean) {
  adminOnly(user);
  if (userId === user.id) throw new ForbiddenError("Sami sebe deaktivovat nemůžete.");
  if (!active) await assertNotLastAdmin(db, userId);
  const r = await db.update(appUsers).set({ active }).where(eq(appUsers.id, userId)).returning({ id: appUsers.id });
  if (!r.length) throw new NotFoundError("Uživatel neexistuje.");
  await writeAudit(db, { userId: user.id, action: active ? "user.activate" : "user.deactivate", entity: "app_users", entityId: userId });
}

export async function setUserBranch(db: AppDb, user: SessionUser, userId: string, branchId: string | null) {
  adminOnly(user);
  await db.update(appUsers).set({ branchId }).where(eq(appUsers.id, userId));
  await writeAudit(db, { userId: user.id, action: "user.branch", entity: "app_users", entityId: userId, diff: { branchId } });
}

// ── Pobočky, portály, šablony ───────────────────────────────────────────────
const optText = z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(160).nullable().default(null));
export const branchSchema = z.object({
  name: z.string().trim().min(2, "Zadejte název.").max(80),
  city: z.string().trim().min(2, "Zadejte město.").max(80),
  address: optText,
  phone: optText,
  email: z.preprocess((v) => (v === "" ? null : v), z.email("Neplatný e-mail.").nullable().default(null)),
});

export async function saveBranch(db: AppDb, user: SessionUser, id: string | null, input: z.infer<typeof branchSchema>) {
  adminOnly(user);
  const v = branchSchema.parse(input);
  if (id) {
    const r = await db.update(branches).set(v).where(eq(branches.id, id)).returning({ id: branches.id });
    if (!r.length) throw new NotFoundError("Pobočka neexistuje.");
  } else {
    const [r] = await db.insert(branches).values(v).returning({ id: branches.id });
    id = r!.id;
  }
  await writeAudit(db, { userId: user.id, action: "branch.save", entity: "branches", entityId: id, diff: v });
}

export async function setPortalActive(db: AppDb, user: SessionUser, portalId: string, active: boolean) {
  adminOnly(user);
  const [p] = await db.select({ code: portals.code }).from(portals).where(eq(portals.id, portalId));
  if (!p) throw new NotFoundError("Portál neexistuje.");
  if (p.code === "own_web" && !active) throw new ConstraintError("Vlastní web vypnout nejde.");
  await db.update(portals).set({ active }).where(eq(portals.id, portalId));
  await writeAudit(db, { userId: user.id, action: active ? "portal.activate" : "portal.deactivate", entity: "portals", entityId: portalId });
}

/** Potvrzení právní kontroly šablony – bez něj smlouva mimo demo nejde k podpisu. */
export async function setTemplateReviewed(db: AppDb, user: SessionUser, templateId: string, date: string | null) {
  adminOnly(user);
  if (date !== null) z.iso.date().parse(date);
  const r = await db.update(contractTemplates).set({ legalReviewedAt: date }).where(eq(contractTemplates.id, templateId)).returning({ id: contractTemplates.id });
  if (!r.length) throw new NotFoundError("Šablona neexistuje.");
  await writeAudit(db, { userId: user.id, action: "template.legal_review", entity: "contract_templates", entityId: templateId, diff: { legalReviewedAt: date } });
}

// ── Audit ───────────────────────────────────────────────────────────────────
export type AuditFilters = { action?: string; entity?: string; userId?: string; from?: string; to?: string; page?: number };
export const AUDIT_PAGE = 50;

export async function listAudit(db: AppDb, user: SessionUser, f: AuditFilters) {
  adminOnly(user);
  const conds: (SQL | undefined)[] = [
    f.action ? or(eq(auditLog.action, f.action), ilike(auditLog.action, `${f.action.replace(/[%_]/g, "")}.%`)) : undefined,
    f.entity ? eq(auditLog.entity, f.entity) : undefined,
    f.userId ? eq(auditLog.userId, f.userId) : undefined,
    f.from ? gte(auditLog.createdAt, `${f.from}T00:00:00+01:00`) : undefined,
    f.to ? lt(auditLog.createdAt, new Date(new Date(`${f.to}T00:00:00+01:00`).getTime() + 86_400_000).toISOString()) : undefined,
  ];
  const where = and(...conds);
  const page = Math.max(1, f.page ?? 1);
  const [rows, [total], entities, users] = await Promise.all([
    db.select({ a: auditLog, first: appUsers.firstName, last: appUsers.lastName }).from(auditLog).leftJoin(appUsers, eq(appUsers.id, auditLog.userId))
      .where(where).orderBy(desc(auditLog.createdAt)).limit(AUDIT_PAGE).offset((page - 1) * AUDIT_PAGE),
    db.select({ n: count() }).from(auditLog).where(where),
    db.selectDistinct({ entity: auditLog.entity }).from(auditLog).orderBy(asc(auditLog.entity)),
    db.select({ id: appUsers.id, first: appUsers.firstName, last: appUsers.lastName }).from(appUsers).orderBy(asc(appUsers.lastName)),
  ]);
  return { rows, total: total?.n ?? 0, page, entities: entities.map((e) => e.entity), users };
}

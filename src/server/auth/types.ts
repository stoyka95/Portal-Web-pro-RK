export type Role = "admin" | "broker" | "assistant";

/** Přihlášený zaměstnanec. Všechny serverové akce dostávají aktéra explicitně. */
export type SessionUser = {
  id: string;
  role: Role;
  firstName: string;
  lastName: string;
  email: string;
};

export const roleLabel: Record<Role, string> = {
  admin: "Administrátor",
  broker: "Makléř",
  assistant: "Asistentka",
};

export class ForbiddenError extends Error {
  constructor(message = "K této akci nemáte oprávnění.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "Záznam neexistuje.") {
    super(message);
    this.name = "NotFoundError";
  }
}

import {
  getBolmsoAdminEmails,
  isBolmsoAdminEmail,
} from "@bolmso/auth/server";

export function adminEmails(): string[] {
  return getBolmsoAdminEmails();
}

export function isAdminEmail(email: string | undefined | null): boolean {
  return isBolmsoAdminEmail(email);
}

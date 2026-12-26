import type { User } from 'firebase/auth';

const ADMIN_EMAILS = new Set<string>(['fabricio.gamer45@gmail.com']);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

export function isAdminUser(user: User | null): boolean {
  if (!user?.email) return false;
  return isAdminEmail(user.email);
}

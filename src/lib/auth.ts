import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { HttpError } from "./http";

type AdminUser = {
  firstName: string | null;
  emailAddresses: { emailAddress: string; verification: { status: string } | null }[];
} | null;

function list(value: string | undefined, lower = false) {
  return (value ?? "")
    .split(",")
    .map((s) => (lower ? s.trim().toLowerCase() : s.trim()))
    .filter(Boolean);
}

export async function checkAdmin(userId: string, loadUser: () => Promise<AdminUser>) {
  if (list(process.env.ADMIN_USER_IDS).includes(userId))
    return { userId, name: "Administrador" };
  const emails = list(process.env.ADMIN_EMAILS, true);
  if (emails.length) {
    const user = await loadUser();
    if (
      user?.emailAddresses.some(
        (e) =>
          e.verification?.status === "verified" &&
          emails.includes(e.emailAddress.toLowerCase()),
      )
    )
      return { userId, name: user.firstName ?? "Administrador" };
  }
  throw new HttpError(
    403,
    "Esta cuenta no tiene acceso a Urithiru. Añade su ID a ADMIN_USER_IDS en el servidor.",
  );
}

export async function requireAdmin() {
  const { userId } = await auth();
  if (!userId) throw new HttpError(401, "Inicia sesión para continuar.");
  return checkAdmin(userId, currentUser);
}

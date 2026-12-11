import { prisma } from "@/lib/db";

/** Pseudo du profil wiki d'un compte (null s'il n'en a pas encore choisi). */
export async function profilePseudoOf(clerkUserId: string): Promise<string | null> {
  const profile = await prisma.userProfile.findUnique({
    where: { clerkUserId },
    select: { pseudo: true },
  });
  return profile?.pseudo ?? null;
}

/** Nom Clerk d'un compte, utilisé seulement en repli quand le profil wiki n'a pas de pseudo. */
export function clerkName(user: { username: string | null; firstName: string | null }): string | null {
  return user.username ?? user.firstName ?? null;
}

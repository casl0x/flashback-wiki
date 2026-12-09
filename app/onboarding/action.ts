// app/onboarding/action.ts
"use server";

import { invalidateProfilesCache } from "@/lib/actions";
import { prisma } from "@/lib/db";
import { isPseudoTaken } from "@/lib/public-profile";
import { normalizePseudo } from "@/lib/pseudo-rules";
import { auth, clerkClient } from "@clerk/nextjs/server";

export async function completeOnboarding(data: {
  pseudo: string;
  acceptTerms: boolean;
}): Promise<{ error?: string }> {
  const { userId } = await auth();
  if (!userId) throw new Error("Non authentifié");

  if (!data.pseudo.trim()) return { error: "Le pseudo est obligatoire." };
  const checked = normalizePseudo(data.pseudo);
  if (checked.error !== undefined) return { error: checked.error };
  const pseudo = checked.pseudo;
  if (!data.acceptTerms) {
    return { error: "Tu dois accepter les conditions d'utilisation pour continuer." };
  }
  // Le pseudo sert d'adresse au profil public : il doit être unique.
  if (await isPseudoTaken(pseudo, userId)) {
    return { error: "Ce pseudo est déjà pris, choisis-en un autre." };
  }

  await prisma.userProfile.upsert({
    where: { clerkUserId: userId },
    create: {
      clerkUserId: userId,
      pseudo,
      onboardingComplete: true,
      termsAcceptedAt: new Date(),
    },
    update: {
      pseudo,
      onboardingComplete: true,
      termsAcceptedAt: new Date(),
    },
  });

  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    publicMetadata: { onboardingComplete: true },
  });
  await invalidateProfilesCache();
  return {};
}

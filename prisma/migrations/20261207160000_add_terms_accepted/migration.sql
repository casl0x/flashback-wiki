-- Trace de l'acceptation des conditions d'utilisation (onboarding).
ALTER TABLE "UserProfile" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);

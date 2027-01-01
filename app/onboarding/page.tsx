import { AuthScene } from "@/app/_composents/v3/AuthScene";
import { OnboardingForm } from "./OnboardingForm";

export default function OnboardingPage() {
  return (
    <AuthScene title="Bienvenue dans le wiki">
      <OnboardingForm />
    </AuthScene>
  );
}

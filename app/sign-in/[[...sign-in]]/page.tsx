import { AuthScene } from "@/app/_composents/v3/AuthScene";
import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <AuthScene title="Entre dans l'histoire">
      <div className="flex w-full max-w-100 flex-col gap-5">
        <SignIn />
        <p className="m-0 text-[16px] leading-relaxed text-soft">
          Tu peux lire tout le wiki sans compte. Il en faut un pour proposer, suivre des persos et
          gagner des points.
        </p>
      </div>
    </AuthScene>
  );
}

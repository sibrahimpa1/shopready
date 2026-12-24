import { SignIn } from "@/components/sign-in";
import { demoSignIn } from "@/lib/auth";
import { users } from "@/lib/store";

export default async function Home({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need } = await searchParams;
  const demo = demoSignIn();
  return <SignIn people={demo ? users() : null} need={need === "instructor" || need === "learner" ? need : undefined} />;
}

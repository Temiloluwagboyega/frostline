import { Suspense } from "react";
import { SignupForm } from "@/components/auth/AuthForms";

export const metadata = { title: "Create an account" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}

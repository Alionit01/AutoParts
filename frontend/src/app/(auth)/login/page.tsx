import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/auth-page";

export const metadata: Metadata = { title: "Sign in | AutoParts" };

export default function Login() {
  return <AuthPage mode="login" />;
}

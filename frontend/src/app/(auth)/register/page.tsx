import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/auth-page";

export const metadata: Metadata = { title: "Create an account | AutoParts" };

export default function Register({ searchParams }: PageProps<"/register">) {
  return <AuthPage mode="register" searchParams={searchParams} />;
}

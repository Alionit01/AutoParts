import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "./auth-form";
import { getViewer } from "./server";

export async function AuthPage({ mode }: { mode: "login" | "register" }) {
  const viewer = await getViewer();
  if (viewer.status === "authenticated") {
    redirect(viewer.user.role === "admin" ? "/admin" : "/account");
  }

  const creating = mode === "register";
  return (
    <div className="layout-shell auth-layout">
      <section className="auth-panel" aria-labelledby="auth-title">
        <h1 id="auth-title" className="account-title">
          {creating ? "Create your account" : "Sign in to AutoParts"}
        </h1>
        <AuthForm mode={mode} />
        <p className="auth-switch">
          {creating ? "Already have an account?" : "New to AutoParts?"}{" "}
          <Link href={creating ? "/login" : "/register"} className="text-link">
            {creating ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
      <div className="auth-media">
        <Image
          src="/workbench-brake-rotor.webp"
          fill
          sizes="(min-width: 48rem) 56rem, 1px"
          alt=""
        />
      </div>
    </div>
  );
}

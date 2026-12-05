"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_NAME } from "@/lib/config";
import { errorMessage } from "@/lib/errors";

type Mode = "login" | "register";

const COPY = {
  login: {
    title: "Sign in",
    submit: "Sign in",
    switchText: "New here?",
    switchLink: "Create an account",
    switchHref: "/register",
  },
  register: {
    title: "Create your account",
    submit: "Create account",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/login",
  },
} as const;

function Field({
  name,
  label,
  type = "text",
  autoComplete,
}: {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={name} className="text-sm text-muted-foreground">
        {label}
      </label>
      <Input id={name} name={name} type={type} autoComplete={autoComplete} required />
    </div>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const copy = COPY[mode];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError(null);
    setPending(true);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        setError(errorMessage(await response.json().catch(() => null)));
        return;
      }
      queryClient.clear();
      router.replace("/w");
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="w-full max-w-sm">
        <p className="text-sm font-semibold text-muted-foreground">{APP_NAME}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{copy.title}</h1>

        <form onSubmit={onSubmit} className="mt-8 space-y-5">
          {mode === "register" && (
            <>
              <Field name="full_name" label="Full name" autoComplete="name" />
              <Field name="organization_name" label="Company" autoComplete="organization" />
            </>
          )}
          <Field name="email" label="Email" type="email" autoComplete="email" />
          <Field
            name="password"
            label="Password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
          {mode === "register" && (
            <p className="text-xs text-muted-foreground">
              Use at least 8 characters and avoid common passwords.
            </p>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" disabled={pending} className="w-full">
            {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {copy.submit}
          </Button>
        </form>

        <p className="mt-6 text-sm text-muted-foreground">
          {copy.switchText}{" "}
          <Link href={copy.switchHref} className="text-foreground underline underline-offset-4">
            {copy.switchLink}
          </Link>
        </p>
      </div>
    </main>
  );
}
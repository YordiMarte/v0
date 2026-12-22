"use client";

import Image from "next/image";
import Logo from "@/image/v0.png";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_NAME } from "@/lib/config";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
//import { GridBackground } from "@/components/grid-background";
import { AuthBackground } from "@/components/auth-background";

type Mode = "login" | "register";

const COPY = {
  login: {
    title: `Sign in to ${APP_NAME}`,
    subtitle: "Ask questions about your company's documents.",
    submit: "Sign in",
    pending: "Signing in…",
    switchText: "Don't have an account?",
    switchLink: "Sign up",
    switchHref: "/register",
  },
  register: {
    title: "Create your account",
    subtitle: "Set up a private workspace for your company.",
    submit: "Create account",
    pending: "Creating account…",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/login",
  },
} as const;

const ERROR_ID = "auth-error";

const inputClass =
  "h-12 rounded-lg border-white/10 bg-white/[0.03] px-4 text-base placeholder:text-muted-foreground/60 md:text-base";

function BrandMark() {
  return (
    <div className="relative size-20 overflow-hidden rounded-full border border-white/10">
      <Image src={Logo} alt="" fill priority sizes="80px" className="object-cover" />
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function TextField({
  name,
  label,
  type = "text",
  autoComplete,
  placeholder,
  invalid,
}: {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  invalid: boolean;
}) {
  return (
    <Field id={name} label={label}>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        aria-invalid={invalid}
        aria-describedby={invalid ? ERROR_ID : undefined}
        className={inputClass}
      />
    </Field>
  );
}

function PasswordField({
  autoComplete,
  invalid,
  hint,
}: {
  autoComplete: string;
  invalid: boolean;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Field id="password" label="Password">
      <div className="relative">
        <Input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          aria-invalid={invalid}
          aria-describedby={invalid ? ERROR_ID : undefined}
          className={cn(inputClass, "pr-12")}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden />
          ) : (
            <Eye className="size-4" aria-hidden />
          )}
        </button>
      </div>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </Field>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const copy = COPY[mode];
  const invalid = error !== null;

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
    <main className="relative isolate grid min-h-screen place-items-center px-6 py-12">
      <AuthBackground />
      {/* <GridBackground /> */}
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <BrandMark />
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">{copy.title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{copy.subtitle}</p>

        <form onSubmit={onSubmit} className="mt-8 w-full space-y-5 text-left">
          {mode === "register" && (
            <>
              <TextField
                name="full_name"
                label="Full name"
                autoComplete="name"
                placeholder="Jane Doe"
                invalid={invalid}
              />
              <TextField
                name="organization_name"
                label="Company"
                autoComplete="organization"
                placeholder="Acme Inc."
                invalid={invalid}
              />
            </>
          )}

          <TextField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            invalid={invalid}
          />

          <PasswordField
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            invalid={invalid}
            hint={
              mode === "register"
                ? "Use at least 8 characters and avoid common passwords."
                : undefined
            }
          />

          {error && (
            <p
              id={ERROR_ID}
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <Button type="submit" disabled={pending} className="h-12 w-full rounded-lg text-base">
            {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {pending ? copy.pending : copy.submit}
          </Button>
        </form>

        <p className="mt-8 text-sm text-muted-foreground">
          {copy.switchText}{" "}
          <Link
            href={copy.switchHref}
            className="font-medium text-blue-400 underline-offset-4 transition-colors hover:text-blue-300 hover:underline"
          >
            {copy.switchLink}
          </Link>
        </p>
      </div>
    </main>
  );
}
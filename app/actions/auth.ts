"use server";

import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { loginSchema } from "@/lib/validation/auth";

export interface LoginFormState {
  error?: string;
  fieldErrors?: {
    identifier?: string;
    password?: string;
  };
}

const GENERIC_LOGIN_ERROR = "Email/nomor HP atau kata sandi tidak valid.";

function normalizePhoneCandidate(value: string): string {
  return value.replace(/[^0-9+]/g, "");
}

export async function loginAction(
  _prevState: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors: LoginFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "identifier" && !fieldErrors.identifier) {
        fieldErrors.identifier = issue.message;
      }
      if (key === "password" && !fieldErrors.password) {
        fieldErrors.password = issue.message;
      }
    }
    return { fieldErrors };
  }

  const { identifier, password } = parsed.data;
  const phoneCandidate = normalizePhoneCandidate(identifier);

  let user: { id: string; passwordHash: string; aktif: boolean } | null;
  try {
    user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identifier, mode: "insensitive" } },
          { noHp: identifier },
          ...(phoneCandidate && phoneCandidate !== identifier
            ? [{ noHp: phoneCandidate }]
            : []),
        ],
      },
      select: {
        id: true,
        passwordHash: true,
        aktif: true,
      },
    });
  } catch {
    return {
      error:
        "Tidak dapat terhubung ke database. Pastikan server PostgreSQL sudah berjalan.",
    };
  }

  if (!user || !user.aktif) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await deleteSession();
  redirect("/login");
}

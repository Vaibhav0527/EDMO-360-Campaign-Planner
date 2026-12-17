import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { findUserByEmail } from "@/lib/repositories/user.repository";
import { recordAuditLog } from "@/lib/repositories/audit.repository";

const credentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Connected University Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const user = await findUserByEmail(parsed.data.email);
        if (!user) {
          return null;
        }

        const passwordMatches = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash,
        );
        if (!passwordMatches) {
          return null;
        }

        await recordAuditLog({
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: "USER_SIGNED_IN",
          entityType: "User",
          entityId: user.id,
          details: { method: "credentials" },
        }).catch((err) => {
          console.error("[AUTH_AUDIT_ERROR]", err);
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          title: user.title,
        };
      },
    }),
  ],
});

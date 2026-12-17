import { User, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function findUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { id } });
}

export async function findUserByEmail(email: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

export async function listUsers(): Promise<Omit<User, "passwordHash">[]> {
  return prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      title: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
}

export async function upsertSeedUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  title: string;
}): Promise<User> {
  const normalizedEmail = input.email.toLowerCase();
  return prisma.user.upsert({
    where: { email: normalizedEmail },
    update: {
      name: input.name,
      passwordHash: input.passwordHash,
      role: input.role,
      title: input.title,
    },
    create: {
      email: normalizedEmail,
      name: input.name,
      passwordHash: input.passwordHash,
      role: input.role,
      title: input.title,
    },
  });
}

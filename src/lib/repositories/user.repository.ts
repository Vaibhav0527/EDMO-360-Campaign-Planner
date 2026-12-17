import { User, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function findUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { id } });
}

export async function findUserByEmail(email: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

export async function listUsers(): Promise<User[]> {
  return prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
}

export async function upsertSeedUser(input: {
  email: string;
  name: string;
  role: UserRole;
  title: string;
}): Promise<User> {
  const normalizedEmail = input.email.toLowerCase();
  return prisma.user.upsert({
    where: { email: normalizedEmail },
    update: {
      name: input.name,
      role: input.role,
      title: input.title,
    },
    create: {
      email: normalizedEmail,
      name: input.name,
      role: input.role,
      title: input.title,
    },
  });
}

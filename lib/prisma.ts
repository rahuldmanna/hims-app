import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const TRANSIENT_PRISMA_CODES = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);

function isTransientConnectionError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && TRANSIENT_PRISMA_CODES.has(err.code)) {
    return true;
  }

  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("can't reach database server") ||
      msg.includes("server has closed the connection") ||
      msg.includes("connection terminated unexpectedly") ||
      msg.includes("connection reset") ||
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("socket hang up")
    );
  }

  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTransientRetry<T>(
  basePrisma: PrismaClient,
  operation: () => Promise<T>
): Promise<T> {
  const backoffsMs = [400, 1000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= backoffsMs.length; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (!isTransientConnectionError(err) || attempt === backoffsMs.length) {
        throw err;
      }
      await sleep(backoffsMs[attempt]);
      await basePrisma.$connect().catch(() => undefined);
    }
  }

  throw lastError;
}

function createResilientPrismaClient(basePrisma: PrismaClient): PrismaClient {
  const delegateCache = new Map<PropertyKey, unknown>();

  return new Proxy(basePrisma, {
    get(target, prop, receiver) {
      if (prop === "$transaction") {
        return (...args: Parameters<PrismaClient["$transaction"]>) =>
          withTransientRetry(basePrisma, () =>
            (target.$transaction as (...a: unknown[]) => Promise<unknown>)(...args)
          );
      }

      const value = Reflect.get(target, prop, receiver);

      // Wrap Prisma model delegates (e.g. prisma.patient, prisma.bill)
      if (
        typeof prop === "string" &&
        !prop.startsWith("$") &&
        !prop.startsWith("_") &&
        value !== null &&
        typeof value === "object"
      ) {
        const cached = delegateCache.get(prop);
        if (cached) return cached;

        const delegateProxy = new Proxy(value as Record<PropertyKey, unknown>, {
          get(delegateTarget, methodProp, delegateReceiver) {
            const method = Reflect.get(delegateTarget, methodProp, delegateReceiver);
            if (typeof method !== "function") {
              return method;
            }
            return (...args: unknown[]) =>
              withTransientRetry(basePrisma, () =>
                (method as (...a: unknown[]) => Promise<unknown>).apply(delegateTarget, args)
              );
          },
        });

        delegateCache.set(prop, delegateProxy);
        return delegateProxy;
      }

      if (typeof value === "function") {
        return value.bind(target);
      }

      return value;
    },
  });
}

const basePrisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.prisma = basePrisma;

export const prisma: PrismaClient = createResilientPrismaClient(basePrisma);

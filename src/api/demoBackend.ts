import { API_BASE } from "./config";
import type { Withdrawal } from "@/types/withdrawal";

/** Задержка, имитирующая сетевой запрос в демо. */
const LATENCY_MS = 600;

const withdrawalsById = new Map<string, Withdrawal>();
const withdrawalsByIdempotencyKey = new Map<string, Withdrawal>();

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const abortError = (): DOMException => new DOMException("Aborted", "AbortError");

/** Задержка с поддержкой отмены: демо ведет себя как настоящий fetch. */
const wait = (signal?: AbortSignal | null): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());

      return;
    }
    const timer = setTimeout(resolve, LATENCY_MS);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true },
    );
  });

/** Создает заявку: та же логика, что в route handler, но в браузере. */
const createWithdrawal = async (init?: RequestInit): Promise<Response> => {
  if (init?.headers && new Headers(init.headers).get("X-Force-Error") === "true") {
    return jsonResponse({ message: "Симуляция ошибки сервера (для проверки UI)" }, 500);
  }

  const idempotencyKey = new Headers(init?.headers).get("Idempotency-Key");
  if (!idempotencyKey) {
    return jsonResponse({ message: "Idempotency-Key required" }, 400);
  }

  const existing = withdrawalsByIdempotencyKey.get(idempotencyKey);
  if (existing) {
    return jsonResponse(
      { message: "Заявка с таким ключом уже создана", withdrawalId: existing.id },
      409,
    );
  }

  const rawBody = typeof init?.body === "string" ? init.body : "{}";
  const body = JSON.parse(rawBody) as { amount?: unknown; destination?: unknown };
  const amount = Number(body.amount);
  const destination = String(body.destination ?? "").trim();

  if (!Number.isFinite(amount) || amount <= 0 || !destination) {
    return jsonResponse({ message: "Invalid amount or destination" }, 400);
  }

  const withdrawal: Withdrawal = {
    id: `wd_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    amount,
    destination,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  withdrawalsByIdempotencyKey.set(idempotencyKey, withdrawal);
  withdrawalsById.set(withdrawal.id, withdrawal);

  return jsonResponse(withdrawal);
};

/** Демо-бэкенд вместо route handlers: статическая сборка не может их содержать. */
export const demoFetch = async (url: string, init?: RequestInit): Promise<Response> => {
  await wait(init?.signal);

  const path = url.replace(API_BASE, "");
  const method = (init?.method ?? "GET").toUpperCase();
  const idMatch = /^\/v1\/withdrawals\/([^/]+)$/.exec(path);

  if (method === "POST" && path === "/v1/withdrawals") {
    return createWithdrawal(init);
  }

  if (method === "GET" && idMatch) {
    const withdrawal = withdrawalsById.get(decodeURIComponent(idMatch[1]));

    return withdrawal
      ? jsonResponse(withdrawal)
      : jsonResponse({ message: "Withdrawal not found" }, 404);
  }

  return jsonResponse({ message: "Not found" }, 404);
};

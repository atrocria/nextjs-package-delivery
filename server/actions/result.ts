import "server-only";
import { AuthenticationRequired, PasswordConfirmationFailed } from "@/server/data/session";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: "AUTH_REQUIRED" | "PASSWORD_CONFIRMATION_FAILED" | "ERROR" };

export async function actionResult<T>(operation: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await operation() };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "The request could not be completed.",
      code: error instanceof AuthenticationRequired ? "AUTH_REQUIRED"
        : error instanceof PasswordConfirmationFailed ? "PASSWORD_CONFIRMATION_FAILED" : "ERROR",
    };
  }
}


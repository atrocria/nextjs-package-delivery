"use server";

import { actionResult } from "@/server/actions/result";
import { requiredText } from "@/models/validation";
import type { AccountCredentials, CustomerRegistration, ProfileContactUpdate } from "@/models/account";
import { getCurrentAccount, signInUser, signUpUser, signOutUser, updateProfileContact } from "@/server/data/auth";

export async function loadCurrentAccount() {
  return actionResult(getCurrentAccount);
}

export async function signIn(input: AccountCredentials) {
  return actionResult(async () => {
    if (!input || typeof input !== "object") throw new Error("Sign-in details are required.");
    const email = requiredText(input.email, "Email", 320);
    if (typeof input.password !== "string" || !input.password) throw new Error("Password is required.");
    await signInUser({ email, password: input.password });
  });
}

export async function signUp(input: CustomerRegistration) {
  return actionResult(async () => {
    if (!input || typeof input !== "object") throw new Error("Registration details are required.");
    const email = requiredText(input.email, "Email", 320);
    const fullName = requiredText(input.fullName, "Full name", 100);
    const phone = requiredText(input.phone, "Phone", 20);
    const address = requiredText(input.address, "Address");
    if (typeof input.password !== "string" || input.password.length < 8) throw new Error("Your password must contain at least 8 characters.");
    await signUpUser({ email, password: input.password, fullName, phone, address });
  });
}

export async function signOut() {
  return actionResult(async () => {
    await signOutUser();
  });
}

export async function updateContactDetails(input: ProfileContactUpdate) {
  return actionResult(async () => {
    if (!input || typeof input !== "object") throw new Error("Contact details are required.");
    const phone = requiredText(input.phone, "Phone", 20);
    const address = requiredText(input.address, "Address");
    if (typeof input.password !== "string" || !input.password || input.password.length > 1024) {
      throw new Error("Enter your password to confirm these changes.");
    }
    return updateProfileContact({ phone, address, password: input.password });
  });
}

"use server";

import { actionResult } from "@/server/actions/result";
import { parseCustomerRegistration, parseEmailAddress, parseMobilePhone, requiredText } from "@/models/validation";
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
    return signUpUser(parseCustomerRegistration(input));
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
    const email = parseEmailAddress(input.email);
    const phone = parseMobilePhone(input.phone, "Phone number");
    const address = requiredText(input.address, "Address");
    if (typeof input.password !== "string" || !input.password || input.password.length > 1024) {
      throw new Error("Enter your password to confirm these changes.");
    }
    return updateProfileContact({ email, phone, address, password: input.password });
  });
}

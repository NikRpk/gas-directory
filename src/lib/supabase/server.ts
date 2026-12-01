import { createBolmsoServerClient } from "@bolmso/auth/server";

export async function createClient() {
  return createBolmsoServerClient();
}

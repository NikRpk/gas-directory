"use client";

import { createBolmsoBrowserClient } from "@bolmso/auth/client";

let browserClient: ReturnType<typeof createBolmsoBrowserClient> | null = null;

export function createClient() {
  if (browserClient) return browserClient;
  browserClient = createBolmsoBrowserClient();
  return browserClient;
}

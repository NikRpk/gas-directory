import { type NextRequest } from "next/server";
import { handleBolmsoAuthCallback } from "@bolmso/auth/server";

export async function GET(request: NextRequest) {
  return handleBolmsoAuthCallback(request, { defaultNext: "/" });
}

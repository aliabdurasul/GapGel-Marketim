"use server";

import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema, verifyOtpSchema } from "@/lib/validations";
import { headers } from "next/headers";

export type AuthActionResult =
  | { success: true }
  | { success: false; error: string };

export async function sendOtp(formData: FormData): Promise<AuthActionResult> {
  const email = formData.get("email") as string;

  const parsed = loginSchema.safeParse({ email });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  // Rate limit by email
  const rl = await checkRateLimit("otp", email.toLowerCase());
  if (!rl.success) {
    return {
      success: false,
      error: `Çok fazla istek. ${rl.retryAfter} saniye bekleyin.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { shouldCreateUser: true },
  });

  if (error) {
    console.error("[sendOtp]", error);
    return { success: false, error: "OTP gönderilemedi. Lütfen tekrar deneyin." };
  }

  return { success: true };
}

export async function verifyOtp(formData: FormData): Promise<AuthActionResult> {
  const email = formData.get("email") as string;
  const token = formData.get("token") as string;

  const parsed = verifyOtpSchema.safeParse({ email, token });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: "email",
  });

  if (error) {
    return { success: false, error: "Geçersiz veya süresi dolmuş OTP kodu." };
  }

  return { success: true };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}

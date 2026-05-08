"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendOtp, verifyOtp } from "./actions";

export function useSendOtp() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(email: string) {
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.set("email", email);
    const result = await sendOtp(fd);
    setLoading(false);
    if (!result.success) setError(result.error);
    return result;
  }

  return { submit, loading, error };
}

export function useVerifyOtp() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function submit(email: string, token: string, next?: string) {
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.set("email", email);
    fd.set("token", token);
    const result = await verifyOtp(fd);
    setLoading(false);
    if (!result.success) {
      setError(result.error);
    } else {
      router.replace(next ?? "/");
    }
    return result;
  }

  return { submit, loading, error };
}

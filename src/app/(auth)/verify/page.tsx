"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { verifyOtp, sendOtp } from "@/features/auth/actions";
import { OTP_LENGTH } from "@/lib/constants";

function VerifyForm() {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const next = searchParams.get("next") ?? "/";

  async function handleVerify() {
    if (otp.length !== OTP_LENGTH) return;
    setLoading(true);
    const fd = new FormData();
    fd.set("email", email);
    fd.set("token", otp);
    const result = await verifyOtp(fd);
    setLoading(false);

    if (!result.success) {
      toast.error(result.error);
      setOtp("");
      return;
    }

    toast.success("Giriş başarılı");
    router.replace(next);
  }

  async function handleResend() {
    setResending(true);
    const fd = new FormData();
    fd.set("email", email);
    const result = await sendOtp(fd);
    setResending(false);
    if (result.success) {
      toast.success("Yeni kod gönderildi");
    } else {
      toast.error(result.error);
    }
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle>Kodu Girin</CardTitle>
        <CardDescription>
          <span className="font-medium">{email}</span> adresine{" "}
          {OTP_LENGTH} haneli kod gönderdik
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex justify-center">
          <InputOTP
            maxLength={OTP_LENGTH}
            value={otp}
            onChange={setOtp}
            onComplete={handleVerify}
          >
            <InputOTPGroup>
              {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                <InputOTPSlot key={i} index={i} />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>

        <Button
          className="w-full"
          onClick={handleVerify}
          disabled={loading || otp.length !== OTP_LENGTH}
        >
          {loading ? "Doğrulanıyor…" : "Giriş Yap"}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Kodu almadınız mı?{" "}
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="underline underline-offset-4 hover:text-primary disabled:opacity-50"
          >
            {resending ? "Gönderiliyor…" : "Tekrar gönder"}
          </button>
        </p>
      </CardContent>
    </Card>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}

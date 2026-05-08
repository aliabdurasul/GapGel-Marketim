// ─── Abstract channel interface ───────────────────────────────────────────────

export interface NotificationPayload {
  to: string; // phone number or email
  message: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationChannel {
  send(payload: NotificationPayload): Promise<void>;
  name: string;
}

// ─── Netgsm SMS channel ───────────────────────────────────────────────────────

export class NetgsmSmsChannel implements NotificationChannel {
  readonly name = "netgsm_sms";

  async send(payload: NotificationPayload): Promise<void> {
    const usercode = process.env.NETGSM_USERCODE;
    const password = process.env.NETGSM_PASSWORD;
    const msgheader = process.env.NETGSM_MSGHEADER ?? "SESTAKIBRIS";

    if (!usercode || !password) {
      console.warn("[NetgsmSmsChannel] Credentials not configured — skipping SMS");
      return;
    }

    const body = new URLSearchParams({
      usercode,
      password,
      gsmno: payload.to.replace(/\s+/g, ""),
      message: payload.message,
      msgheader,
      dil: "TR",
    });

    const res = await fetch("https://api.netgsm.com.tr/sms/send/get", {
      method: "POST",
      body,
    });

    if (!res.ok) {
      console.error("[NetgsmSmsChannel] HTTP error:", res.status, await res.text());
      // Non-fatal — order flow must not fail on SMS errors
    }
  }
}

// ─── WhatsApp stub (Phase 2) ──────────────────────────────────────────────────

export class WhatsappChannel implements NotificationChannel {
  readonly name = "whatsapp";

  async send(_payload: NotificationPayload): Promise<void> {
    // Phase 2: integrate with WhatsApp Business API
    console.info("[WhatsappChannel] Phase 2 stub — not sending");
  }
}

// ─── Notification service ─────────────────────────────────────────────────────

export class NotificationService {
  private channels: NotificationChannel[];

  constructor(channels: NotificationChannel[] = [new NetgsmSmsChannel()]) {
    this.channels = channels;
  }

  /** Send order SMS to customer */
  async sendOrderStatusSms(phone: string, orderNumber: string, statusLabel: string): Promise<void> {
    if (!phone) return;
    await this.trySend(new NetgsmSmsChannel(), {
      to: phone,
      message: `[${orderNumber}] Siparişiniz: ${statusLabel}. Sorularınız için bizi arayabilirsiniz.`,
    });
  }

  /** Send delivery OTP to customer */
  async sendDeliveryOtp(phone: string, orderNumber: string, otp: string): Promise<void> {
    if (!phone) return;
    await this.trySend(new NetgsmSmsChannel(), {
      to: phone,
      message: `[${orderNumber}] Teslimat OTP kodunuz: ${otp}. Bu kodu kurye görevlisine gösteriniz.`,
    });
  }

  /** Send notification via all configured channels */
  async broadcastToAll(payload: NotificationPayload): Promise<void> {
    await Promise.allSettled(this.channels.map((ch) => this.trySend(ch, payload)));
  }

  private async trySend(channel: NotificationChannel, payload: NotificationPayload): Promise<void> {
    try {
      await channel.send(payload);
    } catch (err) {
      console.error(`[NotificationService] Channel ${channel.name} failed:`, err);
    }
  }
}

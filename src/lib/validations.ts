import { z } from "zod";

// ─── Auth ────────────────────────────────────────────────────────────────────

export const emailSchema = z
  .string()
  .min(1, "E-posta gereklidir")
  .email("Geçerli bir e-posta girin");

export const otpSchema = z
  .string()
  .length(6, "OTP kodu 6 haneli olmalıdır")
  .regex(/^\d+$/, "OTP yalnızca rakamlardan oluşmalıdır");

export const loginSchema = z.object({
  email: emailSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  token: otpSchema,
});

// ─── Order ───────────────────────────────────────────────────────────────────

export const cartItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(99),
});

export const deliveryAddressSchema = z.object({
  line: z.string().min(5, "Adres en az 5 karakter olmalıdır"),
  district: z.string().min(2, "Mahalle/ilçe gereklidir"),
  notes: z.string().max(200).optional(),
});

export const createOrderSchema = z.object({
  tenantId: z.string().uuid(),
  items: z.array(cartItemSchema).min(1, "Sepet boş olamaz"),
  deliveryAddress: deliveryAddressSchema,
  paymentMethod: z.string().min(1, "Ödeme yöntemi seçiniz"),
  promoCode: z.string().optional(),
});

export const transitionOrderSchema = z.object({
  orderId: z.string().uuid(),
  to: z.string().min(1),
  note: z.string().max(500).optional(),
});

// ─── Payment tracking ────────────────────────────────────────────────────────

export const confirmPaymentSchema = z.object({
  orderId: z.string().uuid(),
  externalRef: z.string().max(500).optional(),
  note: z.string().max(500).optional(),
});

export const sendPaymentLinkSchema = z.object({
  orderId: z.string().uuid(),
  link: z.string().url("Geçerli bir URL girin"),
  method: z.string().min(1),
  note: z.string().max(500).optional(),
});

// ─── Product ─────────────────────────────────────────────────────────────────

export const productSchema = z.object({
  name: z.string().min(2, "Ürün adı en az 2 karakter olmalıdır").max(200),
  description: z.string().max(1000).optional(),
  price: z.number().positive("Fiyat 0'dan büyük olmalıdır"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  status: z.enum(["active", "out_of_stock", "hidden"]),
  categoryId: z.string().uuid().optional(),
  barcode: z.string().max(50).optional(),
});

// ─── OTP verify for delivery ─────────────────────────────────────────────────

export const verifyDeliveryOtpSchema = z.object({
  orderId: z.string().uuid(),
  otp: z.string().length(6),
});

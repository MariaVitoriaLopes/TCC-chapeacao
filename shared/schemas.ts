import { z } from 'zod'
import { CHECKLIST_STATUSES } from './types'

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Informe e-mail ou usuário'),
  password: z.string().min(1, 'Informe a senha'),
})

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do cliente'),
  contact: z.string().trim().max(120).default(''),
  phone: z.string().trim().max(120).default(''),
  email: z.union([z.string().trim().email('E-mail inválido'), z.literal('')]).optional().default(''),
})

export const fuelLevelSchema = z.enum(['VAZIO', '1_4', '1_2', '3_4', 'CHEIO'])

export const vehicleSchema = z.object({
  clientId: z.string().min(1, 'Cliente obrigatório'),
  plate: z.string().trim().max(8).default(''),
  brand: z.string().trim().max(80).default(''),
  model: z.string().trim().max(80).default(''),
  km: z.coerce.number().int().min(0, 'KM inválido').default(0),
  fuelLevel: fuelLevelSchema.default('CHEIO'),
  color: z.string().trim().max(40).optional().default(''),
})

export const step1Schema = z.object({
  clientName: z.string().trim().max(120).default(''),
  contact: z.string().trim().max(120).default(''),
  observation: z.string().trim().max(1000).default(''),
})

export const step2Schema = z.object({
  plate: z.string().trim().max(8).default(''),
  brand: z.string().trim().max(80).default(''),
  model: z.string().trim().max(80).default(''),
  km: z.coerce.number().int().min(0, 'KM inválido').default(0),
  fuelLevel: fuelLevelSchema.default('CHEIO'),
})

export const createChecklistSchema = z.object({
  clientId: z.string().optional(),
  vehicleId: z.string().optional(),
  newClient: z
    .object({
      name: z.string().trim().max(120).default(''),
      contact: z.string().trim().max(120).default(''),
      phone: z.string().trim().max(120).default(''),
      observation: z.string().trim().max(1000).default(''),
    })
    .optional(),
  newVehicle: step2Schema.optional(),
  recebimento: step1Schema.optional(),
})

export const patchChecklistSchema = z.object({
  status: z.enum(CHECKLIST_STATUSES).optional(),
  currentStep: z.number().int().min(1).max(3).optional(),
  recebimento: step1Schema.partial().optional(),
  veiculo: step2Schema.partial().optional(),
})

// Aceita apenas imagens raster em base64 — evita SVG (que pode conter script)
// e qualquer data URL que não seja de imagem.
const rasterDataUrl = (maxChars: number, tooLarge: string, invalid: string) =>
  z
    .string()
    .startsWith('data:image/', invalid)
    .max(maxChars, tooLarge)
    .refine(
      (value) => /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value),
      'Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.',
    )

export const photoSchema = z.object({
  // `null` é usado pelas fotos extras (sem canto). Aceitamos null e ausência.
  corner: z
    .enum(['FRONTAL_ESQUERDA', 'FRONTAL_DIREITA', 'TRASEIRA_ESQUERDA', 'TRASEIRA_DIREITA'])
    .nullish(),
  dataUrl: rasterDataUrl(
    8_000_000,
    'Imagem muito grande. Use uma foto de até 8 MB.',
    'Imagem inválida',
  ),
})

export const signatureSchema = z.object({
  kind: z.enum(['CLIENTE', 'RESPONSAVEL']),
  signerName: z.string().trim().min(1, 'Informe o nome do assinante'),
  dataUrl: rasterDataUrl(2_000_000, 'Assinatura muito grande.', 'Assinatura inválida'),
})

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido'),
})

export const tokenSchema = z.object({
  token: z.string().trim().min(10, 'Código inválido'),
})

export const resetPasswordSchema = tokenSchema.extend({
  password: z.string().min(6, 'A senha deve ter ao menos 6 caracteres'),
})

export const changePasswordConfirmSchema = z.object({
  code: z.string().trim().min(10, 'Código inválido'),
  password: z.string().min(6, 'A senha deve ter ao menos 6 caracteres'),
})

export const emailSchema = z.string().trim().email('E-mail inválido')

export const requestEmailChangeSchema = z.object({
  email: emailSchema,
})

export const confirmEmailChangeSchema = z.object({
  code: z.string().trim().min(10, 'Código inválido'),
  email: emailSchema,
})

export type LoginInput = z.infer<typeof loginSchema>
export type ClientInput = z.infer<typeof clientSchema>
export type VehicleInput = z.infer<typeof vehicleSchema>
export type Step1Input = z.infer<typeof step1Schema>
export type Step2Input = z.infer<typeof step2Schema>
/** Tipos de entrada (campos opcionais por causa dos defaults) para os formulários. */
export type Step1FormInput = z.input<typeof step1Schema>
export type Step2FormInput = z.input<typeof step2Schema>
export type VehicleFormInput = z.input<typeof vehicleSchema>
export type CreateChecklistInput = z.infer<typeof createChecklistSchema>
export type PatchChecklistInput = z.infer<typeof patchChecklistSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type RequestEmailChangeInput = z.infer<typeof requestEmailChangeSchema>
export type ConfirmEmailChangeInput = z.infer<typeof confirmEmailChangeSchema>

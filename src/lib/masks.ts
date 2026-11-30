export function onlyDigits(value: string | number | undefined | null): string {
  return String(value ?? '').replace(/\D/g, '')
}

/** (49) 99999-0000 — aceita 10 ou 11 dígitos sem travar a digitação. */
export function formatPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11)
  if (!digits) return ''
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

/** Placa Mercosul/antiga: letras e números, até 7 caracteres. */
export function formatPlate(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7)
}

/** KM com separador de milhar, mantendo apenas os dígitos no formulário. */
export function formatKm(value: string): string {
  const digits = onlyDigits(value).slice(0, 9)
  return digits ? Number(digits).toLocaleString('pt-BR') : ''
}

export function parseNumber(value: string): number {
  const digits = onlyDigits(value)
  return digits ? Number(digits) : 0
}

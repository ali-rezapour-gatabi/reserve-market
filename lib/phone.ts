export function normalizePhone(value: string) {
  const digits = value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632))
    .replace(/\D/g, "")

  if (digits.startsWith("0098")) {
    return `0${digits.slice(4)}`
  }

  if (digits.startsWith("98") && digits.length === 12) {
    return `0${digits.slice(2)}`
  }

  if (digits.startsWith("9") && digits.length === 10) {
    return `0${digits}`
  }

  return digits
}

export function isValidPhone(phone: string) {
  return /^09\d{9}$/.test(phone)
}

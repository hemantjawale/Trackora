export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const PHONE_10_DIGIT_REGEX = /^\d{10}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function validateEmailField(value: string, required = true): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? 'Email address is required' : '';
  }
  if (!trimmed.includes('@') || !EMAIL_REGEX.test(trimmed)) {
    return 'Enter a valid email with @ and domain (e.g. name@example.com)';
  }
  return '';
}

export function sanitizePhoneInput(raw: string): { value: string; error: string } {
  const hasNonDigit = /\D/.test(raw);
  return {
    value: raw.replace(/\D/g, '').slice(0, 10),
    error: hasNonDigit ? 'Only numbers are allowed' : '',
  };
}

export function validatePhoneField(value: string, label = 'Phone'): string {
  if (!PHONE_10_DIGIT_REGEX.test(value.trim())) {
    return `${label} must be exactly 10 digits`;
  }
  return '';
}

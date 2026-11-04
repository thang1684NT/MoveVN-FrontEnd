import i18n from "@/i18n";

const t = (key: string, options?: Record<string, string>) => i18n.t(`validation.${key}`, options);

export function isRequired(value: unknown) {
  return value !== null && value !== undefined && String(value).trim().length > 0;
}

export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isSixDigitOtp(value: string) {
  return /^\d{6}$/.test(value);
}

export function validateFullName(value: string) {
  if (!isRequired(value)) {
    return t("fullNameRequired");
  }

  if (value.trim().length > 200) {
    return t("fullNameTooLong");
  }

  return "";
}

export function validateEmail(value: string) {
  if (!isRequired(value)) {
    return t("emailRequired");
  }

  if (value.trim().length > 256) {
    return t("emailTooLong");
  }

  if (!isEmail(value)) {
    return t("emailInvalid");
  }

  return "";
}

export function validatePassword(value: string, label?: string) {
  const resolvedLabel = (label ?? t("passwordLabel")).trim();
  const lowerLabel = resolvedLabel.toLocaleLowerCase(i18n.resolvedLanguage === "en" ? "en" : "vi");
  if (!isRequired(value)) {
    return t("passwordRequired", { label: lowerLabel });
  }

  if (value.length < 8) {
    return t("passwordMinLength", { label: resolvedLabel });
  }

  return "";
}

export function validateConfirmPassword(password: string, confirmPassword: string) {
  if (!isRequired(confirmPassword)) {
    return t("confirmPasswordRequired");
  }

  if (password !== confirmPassword) {
    return t("confirmPasswordMismatch");
  }

  return "";
}

export function validateOtp(value: string) {
  if (!isRequired(value)) {
    return t("otpRequired");
  }

  if (!isSixDigitOtp(value)) {
    return t("otpLength");
  }

  return "";
}

export function validatePhone(value: string) {
  if (!isRequired(value)) {
    return t("phoneRequired");
  }

  if (!/^0\d{9}$/.test(value.trim())) {
    return t("phoneInvalid");
  }

  return "";
}

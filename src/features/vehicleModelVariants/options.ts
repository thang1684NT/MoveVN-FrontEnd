import i18n from "@/i18n";

const NS = "common";

// Nhãn gốc tiếng Việt dùng làm defaultValue khi thiếu key trong namespace "common".
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: NS, defaultValue });

export const fuelTypeOptions = [
  { value: "Gasoline", label: t("fuel.Gasoline", "Xăng") },
  { value: "Diesel", label: t("fuel.Diesel", "Dầu") },
  { value: "Electric", label: t("fuel.Electric", "Điện") },
  { value: "Hybrid", label: t("fuel.Hybrid", "Hybrid") },
  { value: "Plug-in Hybrid", label: t("fuel.Plug-in Hybrid", "Plug-in Hybrid") },
];

export const motorbikeTypeOptions = [
  { value: "Scooter", label: t("bikeType.Scooter", "Xe tay ga") },
  { value: "Manual", label: t("bikeType.Manual", "Xe số") },
  { value: "Clutch", label: t("bikeType.Clutch", "Xe côn tay") },
  { value: "Sport", label: t("bikeType.Sport", "Xe thể thao") },
  { value: "Cruiser", label: t("bikeType.Cruiser", "Cruiser") },
  { value: "Adventure", label: t("bikeType.Adventure", "Adventure") },
];

export function getFuelTypeLabel(value?: string | null) {
  if (!value) return "-";
  const option = fuelTypeOptions.find((option) => option.value === value);
  // Gọi i18n.t tại thời điểm render để nhãn cập nhật khi đổi ngôn ngữ.
  return option ? t(`fuel.${option.value}`, option.label) : value;
}

export function getMotorbikeTypeLabel(value?: string | null) {
  if (!value) return "-";
  const option = motorbikeTypeOptions.find((option) => option.value === value);
  return option ? t(`bikeType.${option.value}`, option.label) : value;
}

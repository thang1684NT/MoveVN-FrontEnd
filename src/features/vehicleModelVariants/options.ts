import { localizedOption } from "@/i18n/liveLabels";

const NS = "common";

// Nhãn gốc tiếng Việt dùng làm defaultValue khi thiếu key trong namespace "common".
// Mỗi `label` là getter nên luôn theo ngôn ngữ hiện tại thay vì đóng băng lúc import.
export const fuelTypeOptions = [
  localizedOption("Gasoline", NS, "fuel.Gasoline", "Xăng"),
  localizedOption("Diesel", NS, "fuel.Diesel", "Dầu"),
  localizedOption("Electric", NS, "fuel.Electric", "Điện"),
  localizedOption("Hybrid", NS, "fuel.Hybrid", "Hybrid"),
  localizedOption("Plug-in Hybrid", NS, "fuel.Plug-in Hybrid", "Plug-in Hybrid"),
];

export const motorbikeTypeOptions = [
  localizedOption("Scooter", NS, "bikeType.Scooter", "Xe tay ga"),
  localizedOption("Manual", NS, "bikeType.Manual", "Xe số"),
  localizedOption("Clutch", NS, "bikeType.Clutch", "Xe côn tay"),
  localizedOption("Sport", NS, "bikeType.Sport", "Xe thể thao"),
  localizedOption("Cruiser", NS, "bikeType.Cruiser", "Cruiser"),
  localizedOption("Adventure", NS, "bikeType.Adventure", "Adventure"),
];

export function getFuelTypeLabel(value?: string | null) {
  if (!value) return "-";
  const option = fuelTypeOptions.find((item) => item.value === value);
  return option ? option.label : value;
}

export function getMotorbikeTypeLabel(value?: string | null) {
  if (!value) return "-";
  const option = motorbikeTypeOptions.find((item) => item.value === value);
  return option ? option.label : value;
}

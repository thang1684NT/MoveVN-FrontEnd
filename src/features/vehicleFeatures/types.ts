export type VehicleFeatureResponse = {
  id: number;
  name: string;
  nameEn?: string | null;
  vehicleType: string;
  isActive: boolean;
};

export type CreateVehicleFeatureRequest = {
  name: string;
  nameEn?: string | null;
  vehicleType: string;
};

export type UpdateVehicleFeatureRequest = CreateVehicleFeatureRequest & {
  isActive: boolean;
};

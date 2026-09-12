export type PricingRuleResponse = {
  id: number;
  name: string;
  category: "Holiday" | "Tet" | "SpecialEvent";
  adjustmentPercent: number;
  ruleType: "Multiplier" | "FixedPrice";
  multiplier: number | null;
  fixedPrice: number | null;
  brandId: number | null;
  brandName: string | null;
  modelId: number | null;
  modelName: string | null;
  pricingRegionId: number | null;
  pricingRegionCode: string | null;
  priority: number;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
};

export type CreatePricingRuleRequest = {
  name: string;
  category: "Holiday" | "Tet" | "SpecialEvent";
  adjustmentPercent: number;
  pricingRegionId?: number | null;
  startDate: string;
  endDate: string;
};

export type UpdatePricingRuleRequest = CreatePricingRuleRequest & {
  isActive: boolean;
};

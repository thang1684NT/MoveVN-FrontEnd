import type {
  AiConfigTestState,
  AiEntityKind,
  AiSectionKey,
  AiSystemMaps,
} from "@/features/aiSystem/aiSystemModel";
import type {
  AiModel,
  AiPromptTemplate,
  AiProvider,
  AiProviderKey,
  AiSystemConfig,
  AiTask,
  AiTaskConfig,
} from "@/features/aiSystem/types";

export type AiEntity = AiProvider | AiProviderKey | AiModel | AiTask | AiPromptTemplate | AiTaskConfig;

/** Seed values used when opening a create drawer from a contextual action (e.g. "+ Key" on a provider). */
export type AiEntitySeed = Partial<
  AiProvider & AiProviderKey & AiModel & AiTask & AiPromptTemplate & AiTaskConfig
>;

export type AiSectionSharedProps = {
  data: AiSystemConfig;
  maps: AiSystemMaps;
  tests: Record<number, AiConfigTestState>;
  onEdit: (kind: AiEntityKind, entity: AiEntity) => void;
  onCreate: (kind: AiEntityKind, seed?: AiEntitySeed) => void;
  onTestConfig: (configId: number, fallback?: boolean) => void;
  onDeleteModel: (model: AiModel) => Promise<void>;
  onNavigate: (section: AiSectionKey, options?: { taskId?: number }) => void;
};

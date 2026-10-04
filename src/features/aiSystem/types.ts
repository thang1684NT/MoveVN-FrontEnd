export type AiProvider = {
  id: number;
  code: string;
  name: string;
  baseUrl: string | null;
  isEnabled: boolean;
};

export type AiProviderKey = {
  id: number;
  providerId: number;
  name: string;
  hasKey: boolean;
  isActive: boolean;
  priority: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  lastTestStatus: string | null;
  lastTestMessage: string | null;
  lastTestedAt: string | null;
};

export type AiModel = {
  id: number;
  providerId: number;
  modelCode: string;
  displayName: string;
  modelType: string;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  supportsJson: boolean;
  supportsStreaming: boolean;
  supportsTools: boolean;
  isEnabled: boolean;
};

export type AiTask = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  taskType: string;
  isEnabled: boolean;
};

export type AiPromptTemplate = {
  id: number;
  taskId: number;
  name: string;
  version: number;
  systemPrompt: string | null;
  userPromptTemplate: string | null;
  outputSchema: string | null;
  isActive: boolean;
};

export type AiTaskConfig = {
  stepModel?: string | null;
  id: number;
  taskId: number;
  providerId: number;
  modelId: number;
  providerKeyId: number | null;
  promptTemplateId: number | null;
  temperature: number;
  topP: number;
  topK: number | null;
  maxTokens: number | null;
  stopSequences: string | null;
  responseFormat: string;
  isActive: boolean;
  priority: number;
  fallbackOrder: number;
  timeoutSeconds: number;
};

export type AiSystemConfig = {
  providers: AiProvider[];
  providerKeys: AiProviderKey[];
  models: AiModel[];
  tasks: AiTask[];
  promptTemplates: AiPromptTemplate[];
  taskConfigs: AiTaskConfig[];
};

export type AiModelTestResponse = {
  ok: boolean;
  purpose: string;
  provider: string;
  model: string;
  latencyMs: number;
  message: string;
};


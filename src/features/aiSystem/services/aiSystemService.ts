import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type {
  AiModel,
  AiModelTestResponse,
  AiPromptTemplate,
  AiProvider,
  AiProviderKey,
  AiSystemConfig,
  AiTask,
  AiTaskConfig,
} from "@/features/aiSystem/types";

export async function getAiSystemConfig() {
  const res = await apiClient.get<ApiResponse<AiSystemConfig>>(endpoints.admin.aiSystem);
  return res.data.data;
}

export async function saveAiProvider(data: Partial<AiProvider>) {
  const url = data.id ? `${endpoints.admin.aiProviders}/${data.id}` : endpoints.admin.aiProviders;
  const method = data.id ? apiClient.put : apiClient.post;
  const res = await method<ApiResponse<AiProvider>>(url, data);
  return res.data.data;
}

export async function saveAiProviderKey(data: Partial<AiProviderKey> & { apiKey?: string }) {
  const url = data.id ? `${endpoints.admin.aiProviderKeys}/${data.id}` : endpoints.admin.aiProviderKeys;
  const method = data.id ? apiClient.put : apiClient.post;
  const res = await method<ApiResponse<AiProviderKey>>(url, data);
  return res.data.data;
}

export async function saveAiModel(data: Partial<AiModel>) {
  const url = data.id ? `${endpoints.admin.aiModels}/${data.id}` : endpoints.admin.aiModels;
  const method = data.id ? apiClient.put : apiClient.post;
  const res = await method<ApiResponse<AiModel>>(url, data);
  return res.data.data;
}

export async function saveAiTask(data: Partial<AiTask>) {
  const url = data.id ? `${endpoints.admin.aiTasks}/${data.id}` : endpoints.admin.aiTasks;
  const method = data.id ? apiClient.put : apiClient.post;
  const res = await method<ApiResponse<AiTask>>(url, data);
  return res.data.data;
}

export async function deleteAiModel(id: number) {
  await apiClient.delete(`${endpoints.admin.aiModels}/${id}`);
}

export async function saveAiPromptTemplate(data: Partial<AiPromptTemplate>) {
  const url = data.id ? `${endpoints.admin.aiPromptTemplates}/${data.id}` : endpoints.admin.aiPromptTemplates;
  const method = data.id ? apiClient.put : apiClient.post;
  const res = await method<ApiResponse<AiPromptTemplate>>(url, data);
  return res.data.data;
}

export async function saveAiTaskConfig(data: Partial<AiTaskConfig>) {
  const url = data.id ? `${endpoints.admin.aiTaskConfigs}/${data.id}` : endpoints.admin.aiTaskConfigs;
  const method = data.id ? apiClient.put : apiClient.post;
  const res = await method<ApiResponse<AiTaskConfig>>(url, data);
  return res.data.data;
}

export async function testAiTaskConfig(id: number, prompt?: string, fallback = false) {
  const res = await apiClient.post<ApiResponse<Omit<AiModelTestResponse, "latencyMs"> & { latency_ms: number }>>(
    `${endpoints.admin.aiTaskConfigs}/${id}/${fallback ? "test-fallback" : "test"}`,
    JSON.stringify(prompt ?? ""),
    { headers: { "Content-Type": "application/json" } },
  );
  const result = res.data.data;
  return result ? { ...result, latencyMs: result.latency_ms } : undefined;
}

export type AiProviderId = 'openai' | 'xai' | 'anthropic' | 'gemini' | 'local';

export interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiCompletionRequest {
  messages: AiMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AiCompletionResponse {
  content: string;
  model?: string;
  usage?: { promptTokens?: number; completionTokens?: number };
}

export interface AiProvider {
  readonly id: AiProviderId;
  readonly displayName: string;
  complete(request: AiCompletionRequest, apiKey: string): Promise<AiCompletionResponse>;
}

export type AiAction =
  | 'explain'
  | 'fix'
  | 'refactor'
  | 'generate'
  | 'tests'
  | 'review'
  | 'docs'
  | 'build-error';

import { AiProvider, AiCompletionRequest, AiCompletionResponse, AiProviderId } from './types';
import { Logger } from '../utilities/Logger';

const logger = Logger.getInstance();

async function postJson(url: string, body: unknown, headers: Record<string, string>): Promise<any> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`AI provider HTTP ${res.status}: ${text.slice(0, 500)}`);
  }
  return res.json();
}

export class OpenAiProvider implements AiProvider {
  readonly id: AiProviderId = 'openai';
  readonly displayName = 'OpenAI';

  async complete(request: AiCompletionRequest, apiKey: string): Promise<AiCompletionResponse> {
    const model = request.model || 'gpt-4o-mini';
    const data = await postJson(
      'https://api.openai.com/v1/chat/completions',
      {
        model,
        messages: request.messages,
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxTokens ?? 2048
      },
      { Authorization: `Bearer ${apiKey}` }
    );
    return {
      content: data.choices?.[0]?.message?.content ?? '',
      model: data.model,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens
      }
    };
  }
}

export class XaiProvider implements AiProvider {
  readonly id: AiProviderId = 'xai';
  readonly displayName = 'xAI Grok';

  async complete(request: AiCompletionRequest, apiKey: string): Promise<AiCompletionResponse> {
    const model = request.model || 'grok-2-latest';
    const data = await postJson(
      'https://api.x.ai/v1/chat/completions',
      {
        model,
        messages: request.messages,
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxTokens ?? 2048
      },
      { Authorization: `Bearer ${apiKey}` }
    );
    return {
      content: data.choices?.[0]?.message?.content ?? '',
      model: data.model,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens
      }
    };
  }
}

export class AnthropicProvider implements AiProvider {
  readonly id: AiProviderId = 'anthropic';
  readonly displayName = 'Anthropic Claude';

  async complete(request: AiCompletionRequest, apiKey: string): Promise<AiCompletionResponse> {
    const model = request.model || 'claude-3-5-sonnet-latest';
    const system = request.messages.find(m => m.role === 'system')?.content;
    const messages = request.messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role, content: m.content }));

    const data = await postJson(
      'https://api.anthropic.com/v1/messages',
      {
        model,
        max_tokens: request.maxTokens ?? 2048,
        temperature: request.temperature ?? 0.2,
        system: system || undefined,
        messages
      },
      {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      }
    );
    const text = Array.isArray(data.content)
      ? data.content.map((c: any) => c.text || '').join('')
      : '';
    return {
      content: text,
      model: data.model,
      usage: {
        promptTokens: data.usage?.input_tokens,
        completionTokens: data.usage?.output_tokens
      }
    };
  }
}

export class GeminiProvider implements AiProvider {
  readonly id: AiProviderId = 'gemini';
  readonly displayName = 'Google Gemini';

  async complete(request: AiCompletionRequest, apiKey: string): Promise<AiCompletionResponse> {
    const model = request.model || 'gemini-1.5-flash';
    const contents = request.messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
    const systemInstruction = request.messages.find(m => m.role === 'system')?.content;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body: any = { contents };
    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    const data = await postJson(url, body, {});
    const text =
      data.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '';
    return { content: text, model };
  }
}

export class LocalProvider implements AiProvider {
  readonly id: AiProviderId = 'local';
  readonly displayName = 'Local (OpenAI-compatible)';

  constructor(private readonly baseUrl: string = 'http://127.0.0.1:11434/v1') {}

  async complete(request: AiCompletionRequest, apiKey: string): Promise<AiCompletionResponse> {
    const model = request.model || 'llama3';
    const data = await postJson(
      `${this.baseUrl.replace(/\/$/, '')}/chat/completions`,
      {
        model,
        messages: request.messages,
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxTokens ?? 2048
      },
      apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
    );
    return {
      content: data.choices?.[0]?.message?.content ?? '',
      model: data.model
    };
  }
}

export function createProvider(id: AiProviderId, localBaseUrl?: string): AiProvider {
  switch (id) {
    case 'openai':
      return new OpenAiProvider();
    case 'xai':
      return new XaiProvider();
    case 'anthropic':
      return new AnthropicProvider();
    case 'gemini':
      return new GeminiProvider();
    case 'local':
      return new LocalProvider(localBaseUrl || 'http://127.0.0.1:11434/v1');
    default:
      logger.warn(`Unknown AI provider ${id}, falling back to xai`);
      return new XaiProvider();
  }
}

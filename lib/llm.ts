import type { LLMProvider, Settings } from './types';

import { DEFAULT_MODELS } from './settings';

export function formatProviderError(provider: string, status: number, body: string): Error {
  if (status === 401 || status === 403) {
    return new Error(`${provider} rejected the API key (${status}). Check or regenerate your key in Settings.`);
  }
  if (status === 404) {
    return new Error(`${provider} model not found (404). Update the model ID in Settings.`);
  }
  if (status === 429) {
    return new Error(`${provider} rate limit or quota exceeded (429). Wait a moment or switch engine.`);
  }
  if (status >= 500) {
    return new Error(`${provider} service error (${status}). Please try again shortly.`);
  }
  return new Error(`${provider} API error ${status}: ${body.slice(0, 160)}`);
}

// ---------------- Google Gemini API ----------------
export async function completeGemini(
  apiKey: string,
  model = DEFAULT_MODELS.gemini,
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  const targetModel = model || DEFAULT_MODELS.gemini;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: system }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: user }],
        },
      ],
      generationConfig: {
        maxOutputTokens: maxTokens,
        temperature: 0.2,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw formatProviderError('Gemini', res.status, body);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('No content returned by Gemini API');
  return text.trim();
}

async function chatCompletion(
  provider: 'OpenAI' | 'Groq',
  apiKey: string,
  targetModel: string,
  system: string,
  user: string,
  maxTokens: number,
): Promise<string> {
  const endpoint = provider === 'Groq'
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      max_tokens: maxTokens,
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw formatProviderError(provider, res.status, body);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`No content returned by ${provider} API`);
  return text.trim();
}

export async function completeOpenAI(
  apiKey: string,
  model = DEFAULT_MODELS.openai,
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  return chatCompletion('OpenAI', apiKey, model || DEFAULT_MODELS.openai, system, user, maxTokens);
}

export async function completeGroq(
  apiKey: string,
  model = DEFAULT_MODELS.groq,
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  return chatCompletion('Groq', apiKey, model || DEFAULT_MODELS.groq, system, user, maxTokens);
}

// ---------------- Anthropic API ----------------
export async function completeAnthropic(
  apiKey: string,
  model = DEFAULT_MODELS.anthropic,
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  const targetModel = model || DEFAULT_MODELS.anthropic;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: targetModel,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw formatProviderError('Anthropic', res.status, body);
  }

  const data = await res.json();
  return (data.content ?? [])
    .filter((c: any) => c.type === 'text')
    .map((c: any) => c.text)
    .join('')
    .trim();
}

// ---------------- Unified Provider Dispatcher ----------------
export async function completeWithSettings(
  settings: Settings,
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<{ text: string | null; mode: 'ai' | 'local'; providerUsed: string }> {
  const provider = settings.llmProvider;
  const model = settings.models[provider] || DEFAULT_MODELS[provider];

  if (provider === 'gemini' && settings.geminiKey) {
    const text = await completeGemini(settings.geminiKey, model, system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'Gemini' };
  }

  if (provider === 'openai' && settings.openaiKey) {
    const text = await completeOpenAI(settings.openaiKey, model, system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'OpenAI' };
  }

  if (provider === 'groq' && settings.groqKey) {
    const text = await completeGroq(settings.groqKey, model, system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'Groq (Llama 3.3)' };
  }

  if (provider === 'anthropic' && settings.anthropicKey) {
    const text = await completeAnthropic(settings.anthropicKey, model, system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'Anthropic' };
  }

  return { text: null, mode: 'local', providerUsed: 'Local Heuristics' };
}

// ---------------- Test Key Connection ----------------
export async function testKeyConnection(
  provider: LLMProvider,
  key: string,
  model?: string,
): Promise<{ ok: boolean; message: string }> {
  if (!key) return { ok: false, message: 'Please enter an API key.' };
  try {
    if (provider === 'gemini') {
      const res = await completeGemini(key, model || DEFAULT_MODELS.gemini, 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to Gemini (${res.slice(0, 20)})` };
    }
    if (provider === 'openai') {
      const res = await completeOpenAI(key, model || DEFAULT_MODELS.openai, 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to OpenAI (${res.slice(0, 20)})` };
    }
    if (provider === 'groq') {
      const res = await completeGroq(key, model || DEFAULT_MODELS.groq, 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to Groq (${res.slice(0, 20)})` };
    }
    if (provider === 'anthropic') {
      const res = await completeAnthropic(key, model || DEFAULT_MODELS.anthropic, 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to Anthropic (${res.slice(0, 20)})` };
    }
  } catch (e: any) {
    return { ok: false, message: e.message || 'Connection failed' };
  }
  return { ok: true, message: 'Local mode ready' };
}

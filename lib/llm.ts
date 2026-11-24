import type { LLMProvider, Settings } from './types';

// ---------------- Google Gemini API ----------------
export async function completeGemini(
  apiKey: string,
  model = 'gemini-2.0-flash',
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  const targetModel = model || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;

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
    const body = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 160)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('No content returned by Gemini API');
  return text.trim();
}

// ---------------- OpenAI API ----------------
export async function completeOpenAI(
  apiKey: string,
  model = 'gpt-4o-mini',
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  const targetModel = model || 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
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
    const body = await res.text();
    throw new Error(`OpenAI API error ${res.status}: ${body.slice(0, 160)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('No content returned by OpenAI API');
  return text.trim();
}

// ---------------- Groq API (Ultra-Fast Inference) ----------------
export async function completeGroq(
  apiKey: string,
  model = 'llama-3.3-70b-versatile',
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  const targetModel = model || 'llama-3.3-70b-versatile';
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
    const body = await res.text();
    throw new Error(`Groq API error ${res.status}: ${body.slice(0, 160)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('No content returned by Groq API');
  return text.trim();
}

// ---------------- Anthropic API ----------------
export async function completeAnthropic(
  apiKey: string,
  model = 'claude-3-5-haiku-20241022',
  system: string,
  user: string,
  maxTokens = 1500,
): Promise<string> {
  const targetModel = model || 'claude-3-5-haiku-20241022';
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
    const body = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${body.slice(0, 160)}`);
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

  if (provider === 'gemini' && settings.geminiKey) {
    const text = await completeGemini(settings.geminiKey, settings.model || 'gemini-2.0-flash', system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'Gemini' };
  }

  if (provider === 'openai' && settings.openaiKey) {
    const text = await completeOpenAI(settings.openaiKey, settings.model || 'gpt-4o-mini', system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'OpenAI' };
  }

  if (provider === 'groq' && settings.groqKey) {
    const text = await completeGroq(settings.groqKey, settings.model || 'llama-3.3-70b-versatile', system, user, maxTokens);
    return { text, mode: 'ai', providerUsed: 'Groq (Llama 3.3)' };
  }

  if (provider === 'anthropic' && settings.anthropicKey) {
    const text = await completeAnthropic(settings.anthropicKey, settings.model || 'claude-3-5-haiku-20241022', system, user, maxTokens);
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
      const res = await completeGemini(key, model || 'gemini-2.0-flash', 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to Gemini (${res.slice(0, 20)})` };
    }
    if (provider === 'openai') {
      const res = await completeOpenAI(key, model || 'gpt-4o-mini', 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to OpenAI (${res.slice(0, 20)})` };
    }
    if (provider === 'groq') {
      const res = await completeGroq(key, model || 'llama-3.3-70b-versatile', 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to Groq (${res.slice(0, 20)})` };
    }
    if (provider === 'anthropic') {
      const res = await completeAnthropic(key, model || 'claude-3-5-haiku-20241022', 'Respond with OK', 'Test connection', 20);
      return { ok: true, message: `Connected to Anthropic (${res.slice(0, 20)})` };
    }
  } catch (e: any) {
    return { ok: false, message: e.message || 'Connection failed' };
  }
  return { ok: true, message: 'Local mode ready' };
}

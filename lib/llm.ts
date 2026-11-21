// Optional "bring your own key" LLM calls. Without a key, the extension falls back to local heuristics.
export async function complete(apiKey: string, model: string, system: string, user: string, maxTokens = 1500): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body.slice(0, 160)}`);
  }
  const data = await res.json();
  return (data.content ?? []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('').trim();
}

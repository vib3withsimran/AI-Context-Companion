const DEFAULT_CHROME_STORE_URL =
  "https://chromewebstore.google.com/detail/ai-context-companion/dchpdeefnchcehnjjeggbamkmehhmahp";

export function getChromeStoreUrl(utmSource: string): string {
  const rawUrl = process.env.NEXT_PUBLIC_CHROME_STORE_URL || DEFAULT_CHROME_STORE_URL;
  if (rawUrl.includes("utm_source=")) {
    return rawUrl.replace(/utm_source=[^&]+/, `utm_source=${utmSource}`);
  }
  const separator = rawUrl.includes("?") ? "&" : "?";
  return `${rawUrl}${separator}utm_source=${utmSource}`;
}

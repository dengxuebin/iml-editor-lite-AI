let apiKey = '';

export function getSessionApiKey(): string {
  return apiKey;
}

export function setSessionApiKey(value: string): void {
  apiKey = value;
}

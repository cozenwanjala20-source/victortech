export function resolveTurnstileToken(stateToken, formToken) {
  if (typeof formToken === 'string' && formToken.trim()) return formToken;
  if (typeof stateToken === 'string' && stateToken.trim()) return stateToken;
  return '';
}

export function wasTurnstileConsumed(response) {
  return response?.headers?.get('x-turnstile-consumed') === 'true';
}

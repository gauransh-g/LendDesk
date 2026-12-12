/**
 * Error thrown when an API request returns a non-2xx response or network error.
 */
export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const { body, headers, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  let response;
  try {
    response = await fetch(path, {
      credentials: 'include',
      headers: {
        ...(!isFormData && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined && !isFormData ? JSON.stringify(body) : body,
      ...rest,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Please check that the server is running.'
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const apiErr = payload?.error;
    const fallbackMessage =
      response.status >= 500
        ? 'Server error or service unavailable. Please try again.'
        : `Request failed with status ${response.status}`;

    throw new ApiError(
      response.status,
      apiErr?.code || 'REQUEST_FAILED',
      apiErr?.message || fallbackMessage,
      apiErr?.details ?? null
    );
  }

  return payload;
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};

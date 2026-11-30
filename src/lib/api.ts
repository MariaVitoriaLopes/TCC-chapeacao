import type { ApiErrorBody } from '../../shared/types'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly issues?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response

  try {
    response = await fetch(`/api${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar à API. Confira se o servidor está rodando.')
  }

  if (!response.ok) {
    let body: ApiErrorBody = { message: 'Erro na requisição.' }
    try {
      body = (await response.json()) as ApiErrorBody
    } catch {
      /* resposta sem JSON */
    }
    throw new ApiError(response.status, body.message || 'Erro na requisição.', body.issues)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

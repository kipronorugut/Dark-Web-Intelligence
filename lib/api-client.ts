import { getSession } from 'next-auth/react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export interface ApiError {
  error: {
    message: string;
    code: string;
  };
}

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_URL) {
    this.baseUrl = baseUrl;
  }

  private async getHeaders(includeAuth: boolean = true): Promise<HeadersInit> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (includeAuth) {
      const session = await getSession();
      if (session && (session as any).accessToken) {
        headers['Authorization'] = `Bearer ${(session as any).accessToken}`;
      }
    }

    return headers;
  }

  private async handleResponse<T>(response: Response): Promise<T> {
    const responseData = await response.json();

    if (!response.ok) {
      // Handle new error format: { success: false, error: { message, code, ... } }
      // or old format: { error: { message, code } } for backward compatibility
      let error: ApiError;
      
      if (responseData.success === false && responseData.error) {
        error = responseData;
      } else if (responseData.error) {
        error = responseData;
      } else {
        error = {
          error: {
            message: responseData.message || response.statusText || 'An error occurred',
            code: responseData.code || `HTTP_${response.status}`,
          },
        };
      }

      if (process.env.NODE_ENV === 'development') {
        console.error('[API Client] Error:', {
          url: response.url,
          status: response.status,
          error,
        });
      }

      throw new Error(error.error.message || 'API request failed');
    }

    // Handle new success format: { success: true, data: T }
    // or old format: T for backward compatibility
    if (responseData.success === true && responseData.data !== undefined) {
      return responseData.data as T;
    }

    return responseData as T;
  }

  async get<T>(endpoint: string, params?: Record<string, any>, requireAuth: boolean = true): Promise<T> {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach((v) => url.searchParams.append(key, String(v)));
          } else {
            url.searchParams.set(key, String(value));
          }
        }
      });
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: await this.getHeaders(requireAuth),
    });

    return this.handleResponse<T>(response);
  }

  async post<T>(endpoint: string, data?: any, requireAuth: boolean = true): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: await this.getHeaders(requireAuth),
      body: data ? JSON.stringify(data) : undefined,
    });

    return this.handleResponse<T>(response);
  }

  async put<T>(endpoint: string, data?: any, requireAuth: boolean = true): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'PUT',
      headers: await this.getHeaders(requireAuth),
      body: data ? JSON.stringify(data) : undefined,
    });

    return this.handleResponse<T>(response);
  }

  async delete<T>(endpoint: string, requireAuth: boolean = true): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'DELETE',
      headers: await this.getHeaders(requireAuth),
    });

    return this.handleResponse<T>(response);
  }
}

export const apiClient = new ApiClient();


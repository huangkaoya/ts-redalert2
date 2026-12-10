import { createUuid } from '../../util/createUuid';
import type {
  VictoryProductId,
  VictoryShopClientConfig,
  VictoryShopHumanVerification,
  VictoryShopState,
} from './types';

export class VictoryShopApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export class VictoryShopService {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async getClientConfig(): Promise<VictoryShopClientConfig> {
    const config = await this.request<Partial<VictoryShopClientConfig> & { turnstileSiteKey?: unknown }>('/api/client-config');
    const legacyVerificationRequired = typeof config.turnstileSiteKey === 'string' && config.turnstileSiteKey.length > 0;
    return {
      humanVerificationRequired: typeof config.humanVerificationRequired === 'boolean'
        ? config.humanVerificationRequired
        : legacyVerificationRequired,
      victoryShopCaptchaAppId: typeof config.victoryShopCaptchaAppId === 'string'
        ? config.victoryShopCaptchaAppId
        : null,
      devLoginEnabled: config.devLoginEnabled === true,
    };
  }

  async requestLoginCode(email: string, humanVerification?: VictoryShopHumanVerification): Promise<{ ok: boolean; devLoginCode?: string }> {
    return this.request('/api/auth/request-code', {
      method: 'POST',
      body: JSON.stringify({ email, ...(humanVerification ? { humanVerification } : {}) }),
    });
  }

  async verifyLoginCode(email: string, code: string): Promise<void> {
    await this.request('/api/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
  }

  async logout(): Promise<void> {
    await this.request('/api/auth/logout', { method: 'POST' });
  }

  async getState(): Promise<VictoryShopState> {
    return this.request('/api/victory-shop');
  }

  async bindGameAccount(gameUsername: string, password: string, humanVerification?: VictoryShopHumanVerification): Promise<void> {
    await this.request('/api/game-links/password-verify', {
      method: 'POST',
      body: JSON.stringify({ gameUsername, password, ...(humanVerification ? { humanVerification } : {}) }),
    });
  }

  async purchase(gameLinkId: string, productId: VictoryProductId, quantity: number): Promise<void> {
    await this.request('/api/victory-shop/purchase', {
      method: 'POST',
      body: JSON.stringify({ gameLinkId, productId, quantity }),
    });
  }

  async activate(gameLinkId: string, productId: VictoryProductId): Promise<void> {
    await this.request('/api/victory-shop/activate', {
      method: 'POST',
      body: JSON.stringify({ gameLinkId, productId }),
    });
  }

  async gift(recipientEmail: string, amount: number): Promise<void> {
    await this.request('/api/victory-shop/gift', {
      method: 'POST',
      body: JSON.stringify({ recipientEmail, amount, requestId: createUuid() }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(this.baseUrl + path, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
    const text = await response.text();
    let payload: unknown = {};
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = {};
      }
    }
    if (!response.ok) {
      const responseError = (payload as { error?: unknown }).error;
      throw new VictoryShopApiError(
        response.status,
        responseError ? String(responseError) : `HTTP ${response.status}`,
      );
    }
    return payload as T;
  }
}

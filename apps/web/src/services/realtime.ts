import type { RealtimePushEvent } from '@thuytoc/shared-types';
import { getAccessToken } from './api';

type PushHandler = (event: RealtimePushEvent) => void;

/**
 * Real WebSocket client connecting to NestJS `/ws?token=<JWT>` with clean backoff reconnect.
 */
class RealtimeClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private handlers = new Set<PushHandler>();

  subscribe(handler: PushHandler): () => void {
    this.handlers.add(handler);
    this.disposed = false;
    this.ensureConnected();
    return () => {
      this.handlers.delete(handler);
      if (this.handlers.size === 0) {
        this.disconnect();
      }
    };
  }

  private ensureConnected(): void {
    if (this.disposed || this.ws) return;
    const token = getAccessToken();
    if (!token) return;

    const apiEnv = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
    let wsUrl: string;
    if (apiEnv && /^https?:\/\//i.test(apiEnv)) {
      const origin = apiEnv.replace(/\/api\/v1\/?$/i, '').replace(/\/$/, '');
      wsUrl = `${origin.replace(/^http/i, 'ws')}/ws?token=${encodeURIComponent(token)}`;
    } else {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
    }
    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(String(msg.data)) as RealtimePushEvent;
          for (const h of this.handlers) h(parsed);
        } catch {
          // ignore malformed frame
        }
      };

      socket.onclose = () => {
        if (this.ws === socket) this.ws = null;
        if (!this.disposed && this.handlers.size > 0 && getAccessToken()) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.ensureConnected();
          }, 5000);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    } catch {
      this.ws = null;
    }
  }

  disconnect(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const realtimeClient = new RealtimeClient();

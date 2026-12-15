import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { WebSocketServer, WebSocket } from 'ws';
import type { RealtimePushEvent } from '@thuytoc/shared-types';
import type { AuthUserPayload } from '../../common/auth.guard';

@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private wss: WebSocketServer | null = null;
  private readonly userSockets = new Map<string, Set<WebSocket>>();
  private pingTimer: NodeJS.Timeout | null = null;

  attachToHttpServer(httpServer: HttpServer): void {
    if (this.wss) return;
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' });

    this.wss.on('connection', (socket, req) => {
      try {
        const url = new URL(req.url || '/ws', 'http://localhost');
        const token = url.searchParams.get('token') || '';
        const secret = process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me_min_32_chars';
        const decoded = jwt.verify(token, secret) as AuthUserPayload;
        const userId = decoded.sub;

        let set = this.userSockets.get(userId);
        if (!set) {
          set = new Set();
          this.userSockets.set(userId, set);
        }
        set.add(socket);

        const welcome: RealtimePushEvent = {
          type: 'CONNECTED',
          title: 'Kết nối thời gian thực',
          message: 'Đã đồng bộ kênh WebSocket Thủy Tộc.',
          createdAt: new Date().toISOString(),
        };
        socket.send(JSON.stringify(welcome));

        socket.on('close', () => {
          const s = this.userSockets.get(userId);
          if (s) {
            s.delete(socket);
            if (s.size === 0) this.userSockets.delete(userId);
          }
        });
      } catch {
        socket.close(4001, 'UNAUTHORIZED');
      }
    });

    this.pingTimer = setInterval(() => {
      for (const sockets of this.userSockets.values()) {
        for (const ws of sockets) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.ping();
          }
        }
      }
    }, 30000);
  }

  pushToUser(userId: string, event: Omit<RealtimePushEvent, 'createdAt'>): void {
    const sockets = this.userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    const payload: RealtimePushEvent = {
      ...event,
      createdAt: new Date().toISOString(),
    };
    const serialized = JSON.stringify(payload);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }

  getOnlineUserCount(): number {
    return this.userSockets.size;
  }

  onModuleDestroy(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.wss?.close();
    this.wss = null;
    this.userSockets.clear();
  }
}

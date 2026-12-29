import type { Response } from 'express';

export class SseHub {
  private readonly clients = new Set<Response>();
  private readonly heartbeat: NodeJS.Timeout;

  constructor() {
    this.heartbeat = setInterval(() => {
      for (const client of this.clients) {
        client.write(': heartbeat\n\n');
      }
    }, 25_000);
    this.heartbeat.unref();
  }

  add(client: Response): void {
    client.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    client.write('retry: 3000\n\n');
    client.write('event: ready\ndata: {"type":"ready"}\n\n');
    this.clients.add(client);
  }

  remove(client: Response): void {
    this.clients.delete(client);
  }

  broadcast(): void {
    for (const client of this.clients) {
      client.write('event: refresh\ndata: {"type":"votes-changed"}\n\n');
    }
  }

  close(): void {
    clearInterval(this.heartbeat);
    for (const client of this.clients) {
      client.end();
    }
    this.clients.clear();
  }
}

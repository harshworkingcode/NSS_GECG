import type { IncomingMessage, ServerResponse } from 'http';
import { getVercelApp } from '../server.ts';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  try {
    const app = await getVercelApp();
    await new Promise<void>((resolve, reject) => {
      if (res.writableEnded) {
        resolve();
        return;
      }
      const cleanup = () => {
        res.removeListener('finish', onFinish);
        res.removeListener('close', onFinish);
      };
      const onFinish = () => {
        cleanup();
        resolve();
      };
      res.once('finish', onFinish);
      res.once('close', onFinish);

      app(req as never, res as never, (err?: unknown) => {
        cleanup();
        if (err) {
          reject(err);
          return;
        }
        if (res.writableEnded) {
          resolve();
          return;
        }
        if (!res.headersSent) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API endpoint not found.' }));
          resolve();
        }
      });
    });
  } catch (err) {
    console.error('Vercel API handler error:', err);
    const details = err instanceof Error ? err.message : String(err || 'Unknown error');
    if (!res.headersSent && !res.writableEnded) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Internal server error.', details }));
    }
  }
}

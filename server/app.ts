import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { accountsRouter, sessionUser } from './accounts.ts';
import { DuplicateKeyError, type Database } from './database.ts';
import { HttpError, jsonWrites } from './http.ts';
import { profilesRouter } from './profiles.ts';
import { requestsRouter } from './requests.ts';
import { paymentsRouter } from './payments.ts';
import { incidentsRouter } from './incidents.ts';
import { reportsRouter } from './reports.ts';

export function createApp(database: Database, { secure = false, webRoot }: { secure?: boolean; webRoot?: string } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ strictTransportSecurity: secure, contentSecurityPolicy: { directives: { upgradeInsecureRequests: secure ? [] : null } } }));
  app.use('/api', jsonWrites);
  app.put('/api/profile', express.json({ limit: '3mb' }));
  app.use('/api', express.json({ limit: '800kb' }), async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.locals.user = await sessionUser(database, req);
    next();
  });
  app.get('/api/health', async (_req, res) => {
    await database.db.command();
    res.json({ status: 'ok', storage: database.db.storage, database: database.db.name });
  });
  app.use('/api/auth', accountsRouter(database, secure));
  app.use('/api', profilesRouter(database), requestsRouter(database), paymentsRouter(database), incidentsRouter(database), reportsRouter(database));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Không tìm thấy chức năng.' }));
  if (webRoot) app.use(express.static(webRoot, { index: 'index.html' }));

  const errors: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof HttpError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: 'Dữ liệu chưa hợp lệ.', fields: error.issues.map(issue => ({
      field: issue.path.join('.'), message: issue.message,
    })) });
    else if (error instanceof DuplicateKeyError || error.code === 11000) res.status(409).json({ error: 'Dữ liệu này đã được ghi nhận. Hãy tải lại để kiểm tra.' });
    else if (error.status === 413) res.status(413).json({ error: 'Yêu cầu vượt dung lượng cho phép.' });
    else if (error.status === 400) res.status(400).json({ error: 'Định dạng JSON không hợp lệ.' });
    else {
      console.error('Lỗi xử lý:', error instanceof Error ? error.name : 'UnknownError');
      res.status(500).json({ error: 'Có lỗi khi xử lý. Vui lòng thử lại.' });
    }
  };
  app.use(errors);
  return app;
}

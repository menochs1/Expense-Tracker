import http from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadTransactions, addTransactions } from './store.js';
import { loadRules, saveRules } from './rules.js';
import { parseCsv } from './csv.js';
import { assertMonth, monthlySummary } from './summary.js';
import { toJson, toHtml } from './report.js';

export function checkRequest(req) {
  const hosts = [`127.0.0.1:${req.socket.localPort}`, `localhost:${req.socket.localPort}`];
  if (!hosts.includes(req.headers.host)) return 'Forbidden host';
  const origin = req.headers.origin;
  if (origin !== undefined && !hosts.some((h) => origin === `http://${h}`)) return 'Forbidden origin';
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json' && type !== 'text/csv') return 'Unsupported content type';
  }
  return null;
}

const MAX_BODY = 5 * 1024 * 1024;
const fail = (status, msg) => Object.assign(new Error(msg), { status });

function send(res, status, type, body, extra = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...extra,
  });
  res.end(body);
}

function sendJson(res, status, value) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(value));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY) chunks.push(chunk);
  }
  if (size > MAX_BODY) throw fail(413, 'Body too large');
  return Buffer.concat(chunks).toString('utf8');
}

const contentType = (req) => (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
};

const clientError = (fn, status = 400) => {
  try {
    return fn();
  } catch (err) {
    throw Object.assign(err, { status });
  }
};

// Returns { methods: [...], run(req, url) } per path; run returns a sender function.
function routes(res) {
  const month = (url) => assertMonthClient(url.searchParams.get('month'));
  const assertMonthClient = (m) => clientError(() => assertMonth(m));
  const summary = (url) => {
    const m = month(url);
    return monthlySummary(loadTransactions(), loadRules(), m);
  };
  const download = (ext, type, render) => ({
    GET: (req, url) => {
      const m = month(url);
      const body = render(monthlySummary(loadTransactions(), loadRules(), m));
      send(res, 200, type, body, { 'Content-Disposition': `attachment; filename="summary-${m}.${ext}"` });
    },
  });
  return {
    '/api/summary': { GET: (req, url) => sendJson(res, 200, summary(url)) },
    '/api/rules': {
      GET: () => sendJson(res, 200, loadRules()),
      PUT: async (req) => {
        if (contentType(req) !== 'application/json') throw fail(415, 'Expected application/json');
        const text = await readBody(req);
        const body = clientError(() => {
          try {
            return JSON.parse(text);
          } catch {
            throw new Error('Invalid JSON');
          }
        });
        sendJson(res, 200, clientError(() => saveRules(body)));
      },
    },
    '/api/import': {
      POST: async (req) => {
        if (contentType(req) !== 'text/csv') throw fail(415, 'Expected text/csv');
        const text = await readBody(req);
        sendJson(res, 200, addTransactions(clientError(() => parseCsv(text))));
      },
    },
    '/api/export.json': download('json', 'application/json; charset=utf-8', toJson),
    '/api/export.html': download('html', 'text/html; charset=utf-8', toHtml),
  };
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const denied = checkRequest(req);
      if (denied) return sendJson(res, 403, { error: denied });
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (STATIC[path]) {
        if (req.method !== 'GET') throw fail(405, 'Method not allowed');
        const [name, type] = STATIC[path];
        return send(res, 200, type, readFileSync(new URL(`../public/${name}`, import.meta.url)), {
          'Content-Security-Policy': "default-src 'self'",
        });
      }
      const route = routes(res)[path];
      if (!route) throw fail(404, 'Not found');
      if (!Object.hasOwn(route, req.method)) throw fail(405, 'Method not allowed');
      await route[req.method](req, url);
    } catch (err) {
      sendJson(res, err.status ?? 500, { error: err.message });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 3000);
  createServer().listen(port, '127.0.0.1', () => console.log(`Expense tracker running at http://127.0.0.1:${port}`));
}

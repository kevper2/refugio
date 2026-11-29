import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import type { AuthUser, Order, OrderStatus } from './src/types.ts';
import { signAuthToken, store, verifyAuthToken } from './server/store.ts';

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser | null;
}

interface WsClientMeta {
  ws: WebSocket;
  user: AuthUser | null;
  subscribedOrders: Set<string>;
}

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

function extractBearerUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifyAuthToken(header.slice('Bearer '.length).trim());
}

function attachAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  req.authUser = extractBearerUser(req);
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(401).json({ error: 'Acceso restringido a administradores.' });
    return;
  }
  next();
}

function requireCustomerOrStaff(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Iniciá sesión para continuar.' });
    return;
  }
  next();
}

app.use(attachAuth);

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const wsClients = new Map<WebSocket, WsClientMeta>();

function sendWs(ws: WebSocket, event: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, payload }));
  }
}

function broadcastAll(event: string, payload: unknown) {
  for (const meta of wsClients.values()) {
    sendWs(meta.ws, event, payload);
  }
}

function broadcastAdmin(event: string, payload: unknown) {
  for (const meta of wsClients.values()) {
    if (meta.user?.role === 'admin') {
      sendWs(meta.ws, event, payload);
    }
  }
}

function broadcastOrderUpdate(order: Order) {
  for (const meta of wsClients.values()) {
    const isAdmin = meta.user?.role === 'admin';
    const isBarraOrder = meta.user?.role === 'barra' && order.channel === 'barra';
    const isSubscribed = meta.subscribedOrders.has(order.id);
    if (isAdmin || isBarraOrder || isSubscribed) {
      sendWs(meta.ws, 'order:updated', sanitizeOrderForClient(order, meta.user, isSubscribed));
    }
  }
}

function sanitizeOrderForClient(
  order: Order,
  user: AuthUser | null,
  hasOrderTrackingAccess = false
): Order {
  if (user?.role === 'admin' || user?.role === 'barra' || hasOrderTrackingAccess) {
    return order;
  }
  if (user?.role === 'customer' && order.customerId === user.id) {
    return order;
  }
  return {
    ...order,
    trackingToken: '',
  };
}

wss.on('connection', (ws) => {
  const meta: WsClientMeta = {
    ws,
    user: null,
    subscribedOrders: new Set(),
  };
  wsClients.set(ws, meta);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as {
        type?: string;
        token?: string;
        orderId?: string;
        trackingToken?: string;
      };
      if (msg.type === 'auth') {
        meta.user = verifyAuthToken(msg.token);
        sendWs(ws, 'auth:ack', { authenticated: Boolean(meta.user), role: meta.user?.role ?? null });
      } else if (msg.type === 'subscribe_order' && msg.orderId && msg.trackingToken) {
        const ord = store.getOrderById(msg.orderId);
        if (ord && ord.trackingToken === msg.trackingToken) {
          meta.subscribedOrders.add(ord.id);
        }
      }
    } catch {
      // ignore malformed ws frames
    }
  });

  ws.on('close', () => {
    wsClients.delete(ws);
  });
});

// ---- Public Catalog ----
app.get('/api/menu', (_req, res) => {
  res.json(store.getPublicCatalog());
});

// ---- Auth Routes ----
app.get('/api/auth/status', (req: AuthenticatedRequest, res) => {
  res.json(store.getAuthStatus(req.authUser ?? null));
});

app.post('/api/auth/setup', async (req, res) => {
  try {
    const { adminPassword, barraPassword } = req.body ?? {};
    const user = await store.setupInitialCredentials(
      String(adminPassword ?? ''),
      barraPassword ? String(barraPassword) : undefined
    );
    const token = signAuthToken(user);
    res.json({ user, token, status: store.getAuthStatus(user) });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, password, mode } = req.body ?? {};
    const user = await store.authenticateStaffOrCustomer(
      String(identifier ?? ''),
      String(password ?? ''),
      mode
    );
    if (!user) {
      res.status(401).json({ error: 'Usuario o clave incorrectos.' });
      return;
    }
    const token = signAuthToken(user);
    res.json({ user, token });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, phone, email, password } = req.body ?? {};
    const user = await store.registerCustomer({
      name: String(name ?? ''),
      phone: String(phone ?? ''),
      email: String(email ?? ''),
      password: String(password ?? ''),
    });
    const token = signAuthToken(user);
    res.json({ user, token });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// ---- Orders (Public / Customer / Barra) ----
app.get('/api/orders/my', requireCustomerOrStaff, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  if (user.role === 'admin') {
    res.json(store.getAllOrders());
    return;
  }
  if (user.role === 'barra') {
    res.json(store.getAllOrders().filter((o) => o.channel === 'barra').slice(0, 30));
    return;
  }
  res.json(store.getOrdersForCustomer(user));
});

app.get('/api/orders/:id', (req: AuthenticatedRequest, res) => {
  const order = store.getOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Pedido no encontrado.' });
    return;
  }
  const tokenParam = String(req.query.token ?? '');
  const isAdmin = req.authUser?.role === 'admin';
  const isOwner = req.authUser?.id && req.authUser.id === order.customerId;
  const isBarraOwner = req.authUser?.role === 'barra' && order.channel === 'barra';
  if (!isAdmin && !isOwner && !isBarraOwner && tokenParam !== order.trackingToken) {
    res.status(403).json({ error: 'No autorizado para ver este pedido.' });
    return;
  }
  res.json(order);
});

app.post('/api/orders', async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body ?? {};
    const channel = body.channel === 'barra' ? 'barra' : 'whatsapp_web';

    if (channel === 'barra') {
      if (!req.authUser || (req.authUser.role !== 'barra' && req.authUser.role !== 'admin')) {
        res.status(401).json({
          error: 'El modo barra requiere iniciar sesión con el usuario "barra".',
        });
        return;
      }
    }

    const customerId =
      req.authUser?.role === 'customer' ? req.authUser.id : undefined;

    const order = await store.createOrder({
      channel,
      deliveryMode: body.deliveryMode ?? (channel === 'barra' ? 'barra' : 'retiro'),
      customerId,
      customer: body.customer ?? { name: '' },
      items: body.items ?? [],
      notes: body.notes,
    });

    broadcastAdmin('order:created', order);
    res.status(201).json(order);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// ---- Admin CRM, Payment Verification, Comandera & Pricing ----
app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  res.json(store.getAllOrders());
});

app.patch('/api/admin/orders/:id/payment', requireAdmin, async (req, res) => {
  try {
    const action = req.body?.action === 'reject' ? 'reject' : 'confirm';
    const { order, printJob } = await store.updateOrderPayment(req.params.id, action);
    broadcastOrderUpdate(order);
    if (printJob) {
      broadcastAdmin('print_job:created', printJob);
    }
    res.json({ order, printJob });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
  try {
    const allowed: OrderStatus[] = [
      'pending_payment',
      'preparing',
      'ready',
      'delivered',
      'cancelled',
    ];
    const status = req.body?.status as OrderStatus;
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Estado inválido.' });
      return;
    }
    const order = await store.updateOrderStatus(req.params.id, status);
    broadcastOrderUpdate(order);
    res.json(order);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/orders/:id/reprint', requireAdmin, async (req, res) => {
  try {
    const { order, printJob } = await store.createReprintJob(req.params.id);
    broadcastOrderUpdate(order);
    broadcastAdmin('print_job:created', printJob);
    res.json({ order, printJob });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/admin/print-jobs', requireAdmin, (_req, res) => {
  res.json(store.getPrintJobs());
});

app.patch('/api/admin/print-jobs/:id/ack', requireAdmin, async (req, res) => {
  try {
    const job = await store.ackPrintJob(req.params.id);
    broadcastAdmin('print_job:updated', job);
    res.json(job);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/admin/metrics', requireAdmin, (_req, res) => {
  res.json(store.computeSalesMetrics());
});

app.put('/api/admin/menu/item/:id', requireAdmin, async (req, res) => {
  try {
    const item = await store.updateMenuItem(req.params.id, req.body ?? {});
    broadcastAll('menu:updated', store.getPublicCatalog());
    res.json(item);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/menu/item', requireAdmin, async (req, res) => {
  try {
    const item = await store.addMenuItem(req.body ?? {});
    broadcastAll('menu:updated', store.getPublicCatalog());
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.put('/api/admin/menu/topping/:id', requireAdmin, async (req, res) => {
  try {
    const topping = await store.updateTopping(req.params.id, req.body ?? {});
    broadcastAll('menu:updated', store.getPublicCatalog());
    res.json(topping);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/menu/topping', requireAdmin, async (req, res) => {
  try {
    const topping = await store.addTopping(req.body ?? {});
    broadcastAll('menu:updated', store.getPublicCatalog());
    res.status(201).json(topping);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.put('/api/admin/menu/bread/:id', requireAdmin, async (req, res) => {
  try {
    const bread = await store.updateBread(req.params.id, req.body ?? {});
    broadcastAll('menu:updated', store.getPublicCatalog());
    res.json(bread);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const settings = await store.updateSettings(req.body ?? {});
    broadcastAll('menu:updated', store.getPublicCatalog());
    res.json(settings);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.put('/api/admin/barra-password', requireAdmin, async (req, res) => {
  try {
    await store.setBarraPasswordByAdmin(String(req.body?.password ?? ''));
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

async function startServer() {
  await store.init();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`El Refugio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

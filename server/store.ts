import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AuthStatus,
  AuthUser,
  BreadOption,
  CustomerSummary,
  DeliveryMode,
  MenuItem,
  Order,
  OrderChannel,
  OrderCustomerInfo,
  OrderItem,
  OrderItemTopping,
  OrderStatus,
  PrintJob,
  SalesMetrics,
  StoreSettings,
  ToppingItem,
  UserRole,
} from '../src/types.ts';
import {
  DEFAULT_BREADS,
  DEFAULT_MENU_ITEMS,
  DEFAULT_SETTINGS,
  DEFAULT_TOPPINGS,
} from './defaultData.ts';

interface StoredCustomerAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface PersistedData {
  nextOrderNumber: number;
  adminPasswordHash: string | null;
  barraPasswordHash: string | null;
  breads: BreadOption[];
  menuItems: MenuItem[];
  toppings: ToppingItem[];
  settings: StoreSettings;
  customers: StoredCustomerAccount[];
  orders: Order[];
  printJobs: PrintJob[];
}

export interface IncomingOrderItemInput {
  menuItemId: string | null;
  isCustom: boolean;
  name?: string;
  breadId?: string;
  breadVariant?: string;
  toppingIds: string[];
  quantity: number;
  notes?: string;
}

export interface IncomingOrderInput {
  channel: OrderChannel;
  deliveryMode: DeliveryMode;
  customerId?: string;
  customer: OrderCustomerInfo;
  items: IncomingOrderItemInput[];
  notes?: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

// Session signing key: read from env or generate an ephemeral CSPRNG key in memory
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPasswordHash(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split(':');
    if (parts.length !== 2) {
      resolve(false);
      return;
    }
    const [salt, keyHex] = parts;
    const keyBuf = Buffer.from(keyHex, 'hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err || derivedKey.length !== keyBuf.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(keyBuf, derivedKey));
    });
  });
}

function verifyEnvPasscode(input: string, envValue: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envValue, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface TokenPayload {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  phone?: string;
  email?: string;
  exp: number;
}

export function signAuthToken(user: AuthUser): string {
  const payload: TokenPayload = {
    ...user,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string | undefined): AuthUser | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      id: parsed.id,
      username: parsed.username,
      name: parsed.name,
      role: parsed.role,
      phone: parsed.phone,
      email: parsed.email,
    };
  } catch {
    return null;
  }
}

class RefugioStore {
  private data: PersistedData;
  private writeQueue: Promise<void> = Promise.resolve();
  private initialized = false;

  constructor() {
    this.data = this.createInitialData();
  }

  private createInitialData(): PersistedData {
    return {
      nextOrderNumber: 1001,
      adminPasswordHash: null,
      barraPasswordHash: null,
      breads: structuredClone(DEFAULT_BREADS),
      menuItems: structuredClone(DEFAULT_MENU_ITEMS),
      toppings: structuredClone(DEFAULT_TOPPINGS),
      settings: structuredClone(DEFAULT_SETTINGS),
      customers: [],
      orders: [],
      printJobs: [],
    };
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      const raw = await fs.readFile(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      this.data = {
        nextOrderNumber: parsed.nextOrderNumber ?? 1001,
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        barraPasswordHash: parsed.barraPasswordHash ?? null,
        breads: parsed.breads?.length ? parsed.breads : structuredClone(DEFAULT_BREADS),
        menuItems: parsed.menuItems?.length
          ? parsed.menuItems
          : structuredClone(DEFAULT_MENU_ITEMS),
        toppings: parsed.toppings?.length
          ? parsed.toppings
          : structuredClone(DEFAULT_TOPPINGS),
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        printJobs: Array.isArray(parsed.printJobs) ? parsed.printJobs : [],
      };
    } catch {
      this.data = this.createInitialData();
      await this.persist();
    }
    this.initialized = true;
  }

  private persist(): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      const tmpPath = `${STORE_PATH}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
      await fs.rename(tmpPath, STORE_PATH);
    });
    return this.writeQueue;
  }

  getAuthStatus(user: AuthUser | null): AuthStatus {
    const envAdmin = Boolean(process.env.ADMIN_PASSWORD?.trim());
    const envBarra = Boolean(process.env.BARRA_PASSWORD?.trim());
    return {
      adminConfigured: envAdmin || Boolean(this.data.adminPasswordHash),
      barraConfigured: envBarra || Boolean(this.data.barraPasswordHash),
      user,
    };
  }

  async setupInitialCredentials(adminPassword: string, barraPassword?: string): Promise<AuthUser> {
    const envAdmin = process.env.ADMIN_PASSWORD?.trim();
    if (envAdmin || this.data.adminPasswordHash) {
      throw new Error('Las credenciales de administrador ya están configuradas.');
    }
    if (!adminPassword || adminPassword.trim().length < 4) {
      throw new Error('La clave de administrador debe tener al menos 4 caracteres.');
    }
    this.data.adminPasswordHash = await hashPassword(adminPassword.trim());
    if (barraPassword && barraPassword.trim().length >= 4 && !process.env.BARRA_PASSWORD?.trim()) {
      this.data.barraPasswordHash = await hashPassword(barraPassword.trim());
    }
    await this.persist();
    return {
      id: 'staff-admin',
      username: 'admin',
      name: 'Administrador El Refugio',
      role: 'admin',
    };
  }

  async setBarraPasswordByAdmin(barraPassword: string): Promise<void> {
    if (!barraPassword || barraPassword.trim().length < 4) {
      throw new Error('La clave de barra debe tener al menos 4 caracteres.');
    }
    this.data.barraPasswordHash = await hashPassword(barraPassword.trim());
    await this.persist();
  }

  async authenticateStaffOrCustomer(
    identifier: string,
    password: string,
    mode?: 'admin' | 'barra' | 'customer'
  ): Promise<AuthUser | null> {
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId || !password) return null;

    if (mode === 'admin' || cleanId === 'admin') {
      const envAdmin = process.env.ADMIN_PASSWORD?.trim();
      if (envAdmin) {
        if (verifyEnvPasscode(password, envAdmin)) {
          return {
            id: 'staff-admin',
            username: 'admin',
            name: 'Administrador El Refugio',
            role: 'admin',
          };
        }
        return null;
      }
      if (this.data.adminPasswordHash) {
        const ok = await verifyPasswordHash(password, this.data.adminPasswordHash);
        if (ok) {
          return {
            id: 'staff-admin',
            username: 'admin',
            name: 'Administrador El Refugio',
            role: 'admin',
          };
        }
      }
      return null;
    }

    if (mode === 'barra' || cleanId === 'barra') {
      const envBarra = process.env.BARRA_PASSWORD?.trim();
      if (envBarra) {
        if (verifyEnvPasscode(password, envBarra)) {
          return {
            id: 'staff-barra',
            username: 'barra',
            name: 'Barra Local',
            role: 'barra',
          };
        }
        return null;
      }
      if (this.data.barraPasswordHash) {
        const ok = await verifyPasswordHash(password, this.data.barraPasswordHash);
        if (ok) {
          return {
            id: 'staff-barra',
            username: 'barra',
            name: 'Barra Local',
            role: 'barra',
          };
        }
      }
      return null;
    }

    // Customer login by email or phone
    const customer = this.data.customers.find(
      (c) =>
        c.email.toLowerCase() === cleanId ||
        c.phone.replace(/\D/g, '') === cleanId.replace(/\D/g, '')
    );
    if (!customer) return null;
    const ok = await verifyPasswordHash(password, customer.passwordHash);
    if (!ok) return null;
    return {
      id: customer.id,
      username: customer.email,
      name: customer.name,
      role: 'customer',
      phone: customer.phone,
      email: customer.email,
    };
  }

  async registerCustomer(input: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }): Promise<AuthUser> {
    const name = input.name.trim();
    const phone = input.phone.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    if (!name || !phone || !email) {
      throw new Error('Completá nombre, teléfono y email.');
    }
    if (!password || password.length < 4) {
      throw new Error('La contraseña debe tener al menos 4 caracteres.');
    }

    const exists = this.data.customers.find(
      (c) =>
        c.email.toLowerCase() === email ||
        (phone.replace(/\D/g, '').length >= 6 &&
          c.phone.replace(/\D/g, '') === phone.replace(/\D/g, ''))
    );
    if (exists) {
      throw new Error('Ya existe una cuenta registrada con ese email o teléfono.');
    }

    const account: StoredCustomerAccount = {
      id: `cust-${crypto.randomUUID()}`,
      name,
      phone,
      email,
      passwordHash: await hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    this.data.customers.push(account);
    await this.persist();

    return {
      id: account.id,
      username: account.email,
      name: account.name,
      role: 'customer',
      phone: account.phone,
      email: account.email,
    };
  }

  getPublicCatalog() {
    return {
      breads: this.data.breads,
      menuItems: [...this.data.menuItems].sort((a, b) => a.sortOrder - b.sortOrder),
      toppings: this.data.toppings,
      settings: this.data.settings,
    };
  }

  async createOrder(input: IncomingOrderInput): Promise<Order> {
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('El pedido debe incluir al menos un producto.');
    }

    if (input.channel === 'whatsapp_web') {
      if (!input.customer.name?.trim()) {
        throw new Error('Ingresá tu nombre para tomar el pedido.');
      }
      if (!input.customer.phone?.trim()) {
        throw new Error('Ingresá tu número de teléfono / WhatsApp.');
      }
      if (!input.customer.email?.trim() || !input.customer.email.includes('@')) {
        throw new Error('Ingresá un email válido.');
      }
      if (input.deliveryMode === 'envio' && !input.customer.address?.trim()) {
        throw new Error('Ingresá la dirección para el envío.');
      }
    }

    const verifiedItems: OrderItem[] = [];
    let subtotal = 0;

    for (const rawItem of input.items) {
      const qty = Math.max(1, Math.min(50, Math.floor(Number(rawItem.quantity) || 1)));
      const selectedToppings: OrderItemTopping[] = [];
      let toppingsTotal = 0;

      if (Array.isArray(rawItem.toppingIds)) {
        for (const tId of rawItem.toppingIds) {
          const topping = this.data.toppings.find((t) => t.id === tId && t.available);
          if (topping) {
            selectedToppings.push({
              toppingId: topping.id,
              name: topping.name,
              price: topping.price,
            });
            toppingsTotal += topping.price;
          }
        }
      }

      if (rawItem.isCustom) {
        const bread =
          this.data.breads.find((b) => b.id === rawItem.breadId && b.available) ??
          this.data.breads[0];
        if (!bread) {
          throw new Error('No hay opciones de pan disponibles.');
        }
        if (selectedToppings.length === 0) {
          throw new Error('Elegí al menos un ingrediente para tu sándwich personalizado.');
        }
        const basePrice = bread.customBasePrice + this.data.settings.customSandwichBaseFee;
        const unitPrice = basePrice + toppingsTotal;
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;

        verifiedItems.push({
          id: `oi-${crypto.randomUUID().slice(0, 8)}`,
          menuItemId: null,
          isCustom: true,
          name: rawItem.name?.trim() || 'Sándwich Personalizado',
          category: 'personalizado',
          breadId: bread.id,
          breadName: bread.name,
          breadVariant: rawItem.breadVariant?.trim() || bread.variants?.[0],
          basePrice,
          toppings: selectedToppings,
          quantity: qty,
          unitPrice,
          lineTotal,
          notes: rawItem.notes?.trim() || undefined,
        });
      } else {
        const menuItem = this.data.menuItems.find(
          (m) => m.id === rawItem.menuItemId && m.available
        );
        if (!menuItem) {
          throw new Error('Uno de los productos seleccionados ya no está disponible.');
        }

        let breadName: string | undefined;
        let breadId: string | undefined;
        let breadVariant: string | undefined;
        let breadExtra = 0;

        if (menuItem.supportsBread) {
          const bread =
            this.data.breads.find((b) => b.id === rawItem.breadId && b.available) ??
            this.data.breads[0];
          if (bread) {
            breadId = bread.id;
            breadName = bread.name;
            breadVariant = rawItem.breadVariant?.trim() || bread.variants?.[0];
            breadExtra = bread.extraPrice;
          }
        }

        const basePrice = menuItem.price + breadExtra;
        const unitPrice = basePrice + toppingsTotal;
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;

        verifiedItems.push({
          id: `oi-${crypto.randomUUID().slice(0, 8)}`,
          menuItemId: menuItem.id,
          isCustom: false,
          name: menuItem.name,
          category: menuItem.category,
          breadId,
          breadName,
          breadVariant,
          basePrice,
          toppings: selectedToppings,
          quantity: qty,
          unitPrice,
          lineTotal,
          notes: rawItem.notes?.trim() || undefined,
        });
      }
    }

    const orderNumber = this.data.nextOrderNumber++;
    const code = `REF-${orderNumber}`;
    const deliveryFee =
      input.channel === 'whatsapp_web' && input.deliveryMode === 'envio'
        ? this.data.settings.deliveryFee
        : 0;
    const total = subtotal + deliveryFee;
    const now = new Date().toISOString();

    const customerName =
      input.customer.name?.trim() ||
      (input.channel === 'barra' ? `Cliente Barra #${orderNumber}` : 'Cliente');

    const order: Order = {
      id: `ord-${crypto.randomUUID()}`,
      orderNumber,
      code,
      trackingToken: crypto.randomBytes(12).toString('hex'),
      channel: input.channel,
      deliveryMode: input.channel === 'barra' ? 'barra' : input.deliveryMode,
      customerId: input.customerId,
      customer: {
        name: customerName,
        phone: input.customer.phone?.trim() || undefined,
        email: input.customer.email?.trim().toLowerCase() || undefined,
        address: input.customer.address?.trim() || undefined,
        transferReference: input.customer.transferReference?.trim() || undefined,
      },
      items: verifiedItems,
      subtotal,
      deliveryFee,
      total,
      paymentMethod: 'transferencia',
      paymentStatus: 'pending',
      status: 'pending_payment',
      notes: input.notes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
      printedCount: 0,
    };

    this.data.orders.unshift(order);
    await this.persist();
    return order;
  }

  getOrderById(id: string): Order | undefined {
    return this.data.orders.find((o) => o.id === id);
  }

  getOrdersForCustomer(user: AuthUser): Order[] {
    return this.data.orders.filter(
      (o) =>
        o.customerId === user.id ||
        (user.email && o.customer.email?.toLowerCase() === user.email.toLowerCase()) ||
        (user.phone &&
          o.customer.phone &&
          o.customer.phone.replace(/\D/g, '') === user.phone.replace(/\D/g, ''))
    );
  }

  getAllOrders(): Order[] {
    return this.data.orders;
  }

  getPrintJobs(): PrintJob[] {
    return this.data.printJobs;
  }

  private buildPrintJob(
    order: Order,
    trigger: 'auto_payment_confirmed' | 'manual_reprint'
  ): PrintJob {
    const channelLabel =
      order.channel === 'barra' ? 'BARRA LOCAL (TABLET)' : 'WHATSAPP / WEB';
    const deliveryLabel =
      order.deliveryMode === 'barra'
        ? 'RETIRA EN BARRA'
        : order.deliveryMode === 'envio'
        ? 'ENVÍO A DOMICILIO'
        : 'RETIRO EN LOCAL';

    return {
      id: `pj-${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      orderCode: order.code,
      channel: order.channel,
      createdAt: new Date().toISOString(),
      status: 'queued',
      trigger,
      ticketPayload: {
        code: order.code,
        channelLabel,
        deliveryLabel,
        customerName: order.customer.name,
        customerPhone: order.customer.phone,
        address: order.customer.address,
        transferReference: order.customer.transferReference,
        items: order.items,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        notes: order.notes,
        createdAt: order.createdAt,
        paymentConfirmedAt: order.paymentConfirmedAt,
      },
    };
  }

  async updateOrderPayment(
    orderId: string,
    action: 'confirm' | 'reject'
  ): Promise<{ order: Order; printJob: PrintJob | null }> {
    const order = this.data.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('Pedido no encontrado.');
    }

    const now = new Date().toISOString();
    let printJob: PrintJob | null = null;

    if (action === 'confirm') {
      const wasAlreadyConfirmed = order.paymentStatus === 'confirmed';
      order.paymentStatus = 'confirmed';
      order.paymentConfirmedAt = order.paymentConfirmedAt ?? now;
      if (order.status === 'pending_payment' || order.status === 'cancelled') {
        order.status = 'preparing';
      }
      order.updatedAt = now;

      if (!wasAlreadyConfirmed) {
        order.printedCount += 1;
        order.lastPrintedAt = now;
        printJob = this.buildPrintJob(order, 'auto_payment_confirmed');
        this.data.printJobs.unshift(printJob);
      }
    } else {
      order.paymentStatus = 'rejected';
      order.status = 'cancelled';
      order.updatedAt = now;
    }

    await this.persist();
    return { order, printJob };
  }

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    const order = this.data.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('Pedido no encontrado.');
    }
    if (
      (status === 'preparing' || status === 'ready' || status === 'delivered') &&
      order.paymentStatus !== 'confirmed'
    ) {
      throw new Error('Confirmá primero la transferencia bancaria antes de pasar a cocina.');
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    await this.persist();
    return order;
  }

  async createReprintJob(orderId: string): Promise<{ order: Order; printJob: PrintJob }> {
    const order = this.data.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('Pedido no encontrado.');
    }
    const now = new Date().toISOString();
    order.printedCount += 1;
    order.lastPrintedAt = now;
    order.updatedAt = now;
    const printJob = this.buildPrintJob(order, 'manual_reprint');
    this.data.printJobs.unshift(printJob);
    await this.persist();
    return { order, printJob };
  }

  async ackPrintJob(jobId: string): Promise<PrintJob> {
    const job = this.data.printJobs.find((j) => j.id === jobId);
    if (!job) {
      throw new Error('Trabajo de impresión no encontrado.');
    }
    job.status = 'printed';
    job.printedAt = job.printedAt ?? new Date().toISOString();
    await this.persist();
    return job;
  }

  async updateMenuItem(
    id: string,
    patch: Partial<Pick<MenuItem, 'name' | 'description' | 'price' | 'available'>>
  ): Promise<MenuItem> {
    const item = this.data.menuItems.find((m) => m.id === id);
    if (!item) throw new Error('Ítem del menú no encontrado.');
    if (patch.name !== undefined) item.name = patch.name.trim();
    if (patch.description !== undefined) item.description = patch.description.trim();
    if (patch.price !== undefined) {
      const p = Number(patch.price);
      if (!Number.isFinite(p) || p < 0) throw new Error('Precio inválido.');
      item.price = Math.round(p);
    }
    if (patch.available !== undefined) item.available = Boolean(patch.available);
    await this.persist();
    return item;
  }

  async addMenuItem(input: Omit<MenuItem, 'id' | 'sortOrder'>): Promise<MenuItem> {
    if (!input.name?.trim()) throw new Error('Ingresá el nombre del producto.');
    const price = Number(input.price);
    if (!Number.isFinite(price) || price < 0) throw new Error('Precio inválido.');
    const item: MenuItem = {
      id: `item-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      category: input.category,
      price: Math.round(price),
      supportsBread: Boolean(input.supportsBread),
      supportsExtras: Boolean(input.supportsExtras),
      available: input.available ?? true,
      sortOrder: this.data.menuItems.length + 1,
    };
    this.data.menuItems.push(item);
    await this.persist();
    return item;
  }

  async updateTopping(
    id: string,
    patch: Partial<Pick<ToppingItem, 'name' | 'price' | 'available'>>
  ): Promise<ToppingItem> {
    const topping = this.data.toppings.find((t) => t.id === id);
    if (!topping) throw new Error('Topping no encontrado.');
    if (patch.name !== undefined) topping.name = patch.name.trim();
    if (patch.price !== undefined) {
      const p = Number(patch.price);
      if (!Number.isFinite(p) || p < 0) throw new Error('Precio inválido.');
      topping.price = Math.round(p);
    }
    if (patch.available !== undefined) topping.available = Boolean(patch.available);
    await this.persist();
    return topping;
  }

  async addTopping(input: Omit<ToppingItem, 'id'>): Promise<ToppingItem> {
    if (!input.name?.trim()) throw new Error('Ingresá el nombre del ingrediente.');
    const price = Number(input.price);
    if (!Number.isFinite(price) || price < 0) throw new Error('Precio inválido.');
    const topping: ToppingItem = {
      id: `top-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      category: input.category,
      price: Math.round(price),
      available: input.available ?? true,
    };
    this.data.toppings.push(topping);
    await this.persist();
    return topping;
  }

  async updateBread(
    id: string,
    patch: Partial<Pick<BreadOption, 'extraPrice' | 'customBasePrice' | 'available' | 'subtitle'>>
  ): Promise<BreadOption> {
    const bread = this.data.breads.find((b) => b.id === id);
    if (!bread) throw new Error('Pan no encontrado.');
    if (patch.extraPrice !== undefined) {
      const p = Number(patch.extraPrice);
      if (!Number.isFinite(p) || p < 0) throw new Error('Precio extra inválido.');
      bread.extraPrice = Math.round(p);
    }
    if (patch.customBasePrice !== undefined) {
      const p = Number(patch.customBasePrice);
      if (!Number.isFinite(p) || p < 0) throw new Error('Precio base inválido.');
      bread.customBasePrice = Math.round(p);
    }
    if (patch.available !== undefined) bread.available = Boolean(patch.available);
    if (patch.subtitle !== undefined) bread.subtitle = patch.subtitle.trim();
    await this.persist();
    return bread;
  }

  async updateSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
      deliveryFee:
        patch.deliveryFee !== undefined
          ? Math.max(0, Math.round(Number(patch.deliveryFee) || 0))
          : this.data.settings.deliveryFee,
      customSandwichBaseFee:
        patch.customSandwichBaseFee !== undefined
          ? Math.max(0, Math.round(Number(patch.customSandwichBaseFee) || 0))
          : this.data.settings.customSandwichBaseFee,
    };
    await this.persist();
    return this.data.settings;
  }

  computeSalesMetrics(): SalesMetrics {
    const orders = this.data.orders;
    const confirmedOrders = orders.filter((o) => o.paymentStatus === 'confirmed');
    const pendingOrders = orders.filter((o) => o.paymentStatus === 'pending');

    const totalRevenueConfirmed = confirmedOrders.reduce((sum, o) => sum + o.total, 0);
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayRevenueConfirmed = confirmedOrders
      .filter((o) => o.createdAt.slice(0, 10) === todayKey)
      .reduce((sum, o) => sum + o.total, 0);

    const barraOrders = confirmedOrders.filter((o) => o.channel === 'barra');
    const remoteOrders = confirmedOrders.filter((o) => o.channel === 'whatsapp_web');

    const itemMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    const toppingMap = new Map<string, { name: string; count: number; revenue: number }>();

    for (const order of confirmedOrders) {
      for (const item of order.items) {
        const key = item.isCustom ? 'Sándwich Personalizado' : item.name;
        const prev = itemMap.get(key) ?? { name: key, quantity: 0, revenue: 0 };
        prev.quantity += item.quantity;
        prev.revenue += item.lineTotal;
        itemMap.set(key, prev);

        for (const top of item.toppings) {
          const tPrev = toppingMap.get(top.name) ?? {
            name: top.name,
            count: 0,
            revenue: 0,
          };
          tPrev.count += item.quantity;
          tPrev.revenue += top.price * item.quantity;
          toppingMap.set(top.name, tPrev);
        }
      }
    }

    // Last 7 days daily revenue
    const dailyRevenue: Array<{ date: string; label: string; revenue: number; orders: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' });
      const dayOrders = confirmedOrders.filter((o) => o.createdAt.slice(0, 10) === dateStr);
      dailyRevenue.push({
        date: dateStr,
        label,
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        orders: dayOrders.length,
      });
    }

    // CRM Customer aggregation
    const customerMap = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        email: string;
        registered: boolean;
        orderCount: number;
        totalSpent: number;
        lastOrderAt: string;
        itemCounts: Map<string, number>;
      }
    >();

    for (const acc of this.data.customers) {
      const key = acc.email.toLowerCase();
      customerMap.set(key, {
        key,
        name: acc.name,
        phone: acc.phone,
        email: acc.email,
        registered: true,
        orderCount: 0,
        totalSpent: 0,
        lastOrderAt: acc.createdAt,
        itemCounts: new Map(),
      });
    }

    for (const order of orders) {
      if (order.channel !== 'whatsapp_web') continue;
      const key = (
        order.customer.email ||
        order.customer.phone ||
        order.customer.name
      ).toLowerCase();
      const existing = customerMap.get(key) ?? {
        key,
        name: order.customer.name,
        phone: order.customer.phone ?? '',
        email: order.customer.email ?? '',
        registered: Boolean(order.customerId),
        orderCount: 0,
        totalSpent: 0,
        lastOrderAt: order.createdAt,
        itemCounts: new Map(),
      };
      existing.orderCount += 1;
      if (order.paymentStatus === 'confirmed') {
        existing.totalSpent += order.total;
      }
      if (order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
        existing.name = order.customer.name;
      }
      for (const item of order.items) {
        existing.itemCounts.set(
          item.name,
          (existing.itemCounts.get(item.name) ?? 0) + item.quantity
        );
      }
      customerMap.set(key, existing);
    }

    const customers: CustomerSummary[] = Array.from(customerMap.values())
      .map((c) => ({
        key: c.key,
        name: c.name,
        phone: c.phone,
        email: c.email,
        registered: c.registered,
        orderCount: c.orderCount,
        totalSpent: c.totalSpent,
        lastOrderAt: c.lastOrderAt,
        favoriteItems: Array.from(c.itemCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name]) => name),
      }))
      .sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt));

    return {
      totalRevenueConfirmed,
      todayRevenueConfirmed,
      totalOrdersCount: orders.length,
      confirmedOrdersCount: confirmedOrders.length,
      pendingPaymentCount: pendingOrders.length,
      averageTicket:
        confirmedOrders.length > 0
          ? Math.round(totalRevenueConfirmed / confirmedOrders.length)
          : 0,
      byChannel: {
        barra: {
          count: barraOrders.length,
          revenue: barraOrders.reduce((s, o) => s + o.total, 0),
        },
        whatsapp_web: {
          count: remoteOrders.length,
          revenue: remoteOrders.reduce((s, o) => s + o.total, 0),
        },
      },
      topItems: Array.from(itemMap.values())
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 6),
      topToppings: Array.from(toppingMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      dailyRevenue,
      customers,
    };
  }
}

export const store = new RefugioStore();

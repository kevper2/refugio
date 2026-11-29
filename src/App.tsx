import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { AdminCrmView } from './components/AdminCrmView.tsx';
import { BarraKioskView } from './components/BarraKioskView.tsx';
import {
  CartCheckoutDrawer,
  OrderTrackingModal,
} from './components/CheckoutAndTracking.tsx';
import { MenuBoardView } from './components/MenuBoardView.tsx';
import type {
  AuthStatus,
  AuthUser,
  BreadOption,
  CartItemDraft,
  DeliveryMode,
  MenuItem,
  Order,
  OrderStatus,
  PrintJob,
  SalesMetrics,
  StoreSettings,
  ToppingItem,
} from './types.ts';
import { playKitchenBell } from './utils/format.ts';

type AppView = 'menu' | 'barra' | 'admin';

const INITIAL_SETTINGS: StoreSettings = {
  shopName: 'El Refugio — Sandwich y Focaccias',
  whatsappPhone: '5491155550000',
  bankName: 'Mercado Pago / Banco Nación',
  bankHolder: 'El Refugio Focaccias S.A.S.',
  bankAlias: 'EL.REFUGIO.SANDWICH',
  bankCbu: '0000003100048291048291',
  customSandwichBaseFee: 0,
  deliveryFee: 1500,
};

export default function App() {
  const [view, setView] = useState<AppView>('menu');

  // Catalog state
  const [breads, setBreads] = useState<BreadOption[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [toppings, setToppings] = useState<ToppingItem[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [loadingMenu, setLoadingMenu] = useState(true);

  // Auth state (token kept strictly in React memory)
  const [token, setToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    adminConfigured: true,
    barraConfigured: false,
    user: null,
  });

  // Remote customer cart, history & active order tracking
  const [cart, setCart] = useState<CartItemDraft[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customerHistory, setCustomerHistory] = useState<Order[]>([]);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);

  // Barra active confirmation order
  const [activeBarraOrder, setActiveBarraOrder] = useState<Order | null>(null);

  // Admin CRM & Comandera state
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [printJobs, setPrintJobs] = useState<PrintJob[]>([]);
  const [metrics, setMetrics] = useState<SalesMetrics | null>(null);
  const [autoPrintEnabled, setAutoPrintEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [latestAutoPrintJob, setLatestAutoPrintJob] = useState<PrintJob | null>(null);
  const [globalPrintJob, setGlobalPrintJob] = useState<PrintJob | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, overrideToken?: string): Promise<T> => {
      const headers = new Headers(options.headers);
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      const activeToken = overrideToken ?? tokenRef.current;
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Error en la solicitud.');
      }
      return data as T;
    },
    []
  );

  const loadCatalog = useCallback(async () => {
    try {
      const data = await apiFetch<{
        breads: BreadOption[];
        menuItems: MenuItem[];
        toppings: ToppingItem[];
        settings: StoreSettings;
      }>('/api/menu');
      setBreads(data.breads);
      setMenuItems(data.menuItems);
      setToppings(data.toppings);
      setSettings(data.settings);
    } finally {
      setLoadingMenu(false);
    }
  }, [apiFetch]);

  const loadAuthStatus = useCallback(
    async (overrideToken?: string) => {
      const status = await apiFetch<AuthStatus>('/api/auth/status', {}, overrideToken);
      setAuthStatus(status);
      if (status.user) {
        setAuthUser(status.user);
      }
    },
    [apiFetch]
  );

  const loadAdminData = useCallback(
    async (overrideToken?: string) => {
      const [ordersData, jobsData, metricsData] = await Promise.all([
        apiFetch<Order[]>('/api/admin/orders', {}, overrideToken),
        apiFetch<PrintJob[]>('/api/admin/print-jobs', {}, overrideToken),
        apiFetch<SalesMetrics>('/api/admin/metrics', {}, overrideToken),
      ]);
      setAdminOrders(ordersData);
      setPrintJobs(jobsData);
      setMetrics(metricsData);
    },
    [apiFetch]
  );

  const loadCustomerHistory = useCallback(
    async (overrideToken?: string) => {
      const list = await apiFetch<Order[]>('/api/orders/my', {}, overrideToken);
      setCustomerHistory(list);
    },
    [apiFetch]
  );

  useEffect(() => {
    void loadCatalog();
    void loadAuthStatus();
  }, [loadCatalog, loadAuthStatus]);

  // WebSocket live connection
  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (tokenRef.current) {
          ws.send(JSON.stringify({ type: 'auth', token: tokenRef.current }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as { event: string; payload: unknown };
          if (msg.event === 'menu:updated') {
            const cat = msg.payload as {
              breads: BreadOption[];
              menuItems: MenuItem[];
              toppings: ToppingItem[];
              settings: StoreSettings;
            };
            setBreads(cat.breads);
            setMenuItems(cat.menuItems);
            setToppings(cat.toppings);
            setSettings(cat.settings);
          } else if (msg.event === 'order:created') {
            const created = msg.payload as Order;
            setAdminOrders((prev) =>
              prev.some((o) => o.id === created.id) ? prev : [created, ...prev]
            );
            if (soundEnabled) playKitchenBell();
            if (tokenRef.current) {
              void apiFetch<SalesMetrics>('/api/admin/metrics')
                .then(setMetrics)
                .catch(() => {});
            }
          } else if (msg.event === 'order:updated') {
            const updated = msg.payload as Order;
            setAdminOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
            setTrackedOrder((prev) =>
              prev && prev.id === updated.id ? updated : prev
            );
            setActiveBarraOrder((prev) =>
              prev && prev.id === updated.id ? updated : prev
            );
            if (tokenRef.current && authUser?.role === 'admin') {
              void apiFetch<SalesMetrics>('/api/admin/metrics')
                .then(setMetrics)
                .catch(() => {});
            }
          } else if (msg.event === 'print_job:created') {
            const job = msg.payload as PrintJob;
            setPrintJobs((prev) =>
              prev.some((j) => j.id === job.id) ? prev : [job, ...prev]
            );
            setLatestAutoPrintJob(job);
            setGlobalPrintJob(job);
          } else if (msg.event === 'print_job:updated') {
            const job = msg.payload as PrintJob;
            setPrintJobs((prev) => prev.map((j) => (j.id === job.id ? job : j)));
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [apiFetch, authUser?.role, soundEnabled]);

  // Send auth over WS whenever token changes
  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'auth', token: token ?? '' }));
    }
  }, [token]);

  // Subscribe WS to tracked order or barra order for live payment confirmation updates
  useEffect(() => {
    const ord = trackedOrder ?? activeBarraOrder;
    if (ord && ord.trackingToken && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'subscribe_order',
          orderId: ord.id,
          trackingToken: ord.trackingToken,
        })
      );
    }
  }, [trackedOrder, activeBarraOrder]);

  // Trigger automatic 80mm print dialog if admin is on another admin tab (board/metrics)
  useEffect(() => {
    if (
      authUser?.role === 'admin' &&
      autoPrintEnabled &&
      globalPrintJob &&
      view === 'admin'
    ) {
      if (soundEnabled) playKitchenBell();
      const timer = window.setTimeout(() => {
        window.print();
        void apiFetch<PrintJob>(`/api/admin/print-jobs/${globalPrintJob.id}/ack`, {
          method: 'PATCH',
        })
          .then((acked) => {
            setPrintJobs((prev) => prev.map((j) => (j.id === acked.id ? acked : j)));
          })
          .catch(() => {});
        setGlobalPrintJob(null);
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [authUser?.role, autoPrintEnabled, globalPrintJob, soundEnabled, view, apiFetch]);

  // Auth Handlers
  const handleSetupInitial = async (adminPass: string, barraPass?: string) => {
    const res = await apiFetch<{ user: AuthUser; token: string; status: AuthStatus }>(
      '/api/auth/setup',
      {
        method: 'POST',
        body: JSON.stringify({ adminPassword: adminPass, barraPassword: barraPass }),
      }
    );
    setToken(res.token);
    setAuthUser(res.user);
    setAuthStatus(res.status);
    await loadAdminData(res.token);
  };

  const handleLogin = async (
    identifier: string,
    password: string,
    mode?: 'admin' | 'barra' | 'customer'
  ) => {
    const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, mode }),
    });
    setToken(res.token);
    setAuthUser(res.user);
    setAuthStatus((s) => ({ ...s, user: res.user }));
    if (res.user.role === 'admin') {
      await loadAdminData(res.token);
    } else if (res.user.role === 'customer') {
      await loadCustomerHistory(res.token);
    }
  };

  const handleRegisterCustomer = async (input: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => {
    const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setToken(res.token);
    setAuthUser(res.user);
    setAuthStatus((s) => ({ ...s, user: res.user }));
    await loadCustomerHistory(res.token);
    return res.user;
  };

  const handleLogout = () => {
    setToken(null);
    setAuthUser(null);
    setAuthStatus((s) => ({ ...s, user: null }));
    setAdminOrders([]);
    setPrintJobs([]);
    setMetrics(null);
    setCustomerHistory([]);
    setActiveBarraOrder(null);
  };

  // Cart Handlers
  const addToCart = (draft: CartItemDraft) => {
    setCart((prev) => [...prev, draft]);
  };

  const updateCartQty = (draftId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) =>
          it.draftId === draftId ? { ...it, quantity: it.quantity + delta } : it
        )
        .filter((it) => it.quantity > 0)
    );
  };

  const removeCartItem = (draftId: string) => {
    setCart((prev) => prev.filter((it) => it.draftId !== draftId));
  };

  const reorderPastOrder = (order: Order) => {
    const drafts: CartItemDraft[] = order.items.map((it) => {
      const currentMenu = it.menuItemId
        ? menuItems.find((m) => m.id === it.menuItemId)
        : null;
      const currentBread = it.breadId
        ? breads.find((b) => b.id === it.breadId)
        : undefined;
      const resolvedBase = it.isCustom
        ? (currentBread?.customBasePrice ?? it.basePrice) + settings.customSandwichBaseFee
        : (currentMenu?.price ?? it.basePrice) + (currentBread?.extraPrice ?? 0);

      return {
        draftId: `reorder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        menuItemId: it.menuItemId,
        isCustom: it.isCustom,
        name: it.name,
        category: it.category,
        breadId: it.breadId,
        breadName: currentBread?.name ?? it.breadName,
        breadVariant: it.breadVariant,
        basePrice: resolvedBase,
        toppings: it.toppings.map((tp) => {
          const fresh = toppings.find((t) => t.id === tp.toppingId);
          return {
            toppingId: tp.toppingId,
            name: fresh?.name ?? tp.name,
            price: fresh?.price ?? tp.price,
          };
        }),
        quantity: it.quantity,
        notes: it.notes,
      };
    });
    setCart((prev) => [...prev, ...drafts]);
  };

  // Order Submission
  const submitRemoteOrder = async (payload: {
    deliveryMode: DeliveryMode;
    customer: {
      name: string;
      phone: string;
      email: string;
      address?: string;
      transferReference?: string;
    };
    notes?: string;
  }): Promise<Order> => {
    const order = await apiFetch<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        channel: 'whatsapp_web',
        deliveryMode: payload.deliveryMode,
        customer: payload.customer,
        notes: payload.notes,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          isCustom: c.isCustom,
          name: c.name,
          breadId: c.breadId,
          breadVariant: c.breadVariant,
          toppingIds: c.toppings.map((t) => t.toppingId),
          quantity: c.quantity,
          notes: c.notes,
        })),
      }),
    });

    setCart([]);
    setCartOpen(false);
    setTrackedOrder(order);
    if (authUser?.role === 'customer') {
      void loadCustomerHistory();
    }
    return order;
  };

  const submitBarraOrder = async (payload: {
    customerName: string;
    transferReference?: string;
    items: CartItemDraft[];
  }): Promise<Order> => {
    const order = await apiFetch<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        channel: 'barra',
        deliveryMode: 'barra',
        customer: {
          name: payload.customerName,
          transferReference: payload.transferReference,
        },
        items: payload.items.map((c) => ({
          menuItemId: c.menuItemId,
          isCustom: c.isCustom,
          name: c.name,
          breadId: c.breadId,
          breadVariant: c.breadVariant,
          toppingIds: c.toppings.map((t) => t.toppingId),
          quantity: c.quantity,
          notes: c.notes,
        })),
      }),
    });

    setActiveBarraOrder(order);
    return order;
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F6F0DF] text-[#1C1B18] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FBF7EC]/95 backdrop-blur-sm border-b-2 border-[#0D4D2C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#menu-carta"
            onClick={(e) => {
              e.preventDefault();
              setView('menu');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-2xl font-extrabold text-[#BA1F16] tracking-tight whitespace-nowrap shrink-0"
          >
            El Refugio
          </a>

          {/* Zone 2: Single-line navigation links */}
          <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-bold text-[#0D4D2C] overflow-x-auto">
            <button
              type="button"
              onClick={() => setView('menu')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'menu'
                  ? 'border-[#BA1F16] text-[#BA1F16]'
                  : 'border-transparent hover:text-[#BA1F16]'
              }`}
            >
              La Carta
            </button>
            <a
              href="#armar-sandwich"
              onClick={() => setView('menu')}
              className="hidden sm:inline-block whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#BA1F16] transition-colors"
            >
              Armá el Tuyo
            </a>
            <button
              type="button"
              onClick={() => setView('barra')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'barra'
                  ? 'border-[#BA1F16] text-[#BA1F16]'
                  : 'border-transparent hover:text-[#BA1F16]'
              }`}
            >
              Modo Barra
            </button>
            <button
              type="button"
              onClick={() => setView('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'admin'
                  ? 'border-[#BA1F16] text-[#BA1F16]'
                  : 'border-transparent hover:text-[#BA1F16]'
              }`}
            >
              Admin CRM
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {view === 'menu' ? (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#BA1F16] text-[#FBF7EC] text-xs font-bold flex items-center gap-2 hover:bg-[#93160F] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Tu Pedido ({cartCount})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView('menu')}
                className="px-4 py-2 rounded-xl bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold hover:bg-[#09371f] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                Ver Carta
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {loadingMenu ? (
          <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm font-semibold text-[#0D4D2C]">
            Cargando la carta de El Refugio...
          </div>
        ) : view === 'menu' ? (
          <MenuBoardView
            breads={breads}
            menuItems={menuItems}
            toppings={toppings}
            settings={settings}
            onAddToCart={addToCart}
          />
        ) : view === 'barra' ? (
          <BarraKioskView
            authUser={authUser}
            authStatus={authStatus}
            breads={breads}
            menuItems={menuItems}
            toppings={toppings}
            settings={settings}
            onLoginBarra={(pass) => handleLogin('barra', pass, 'barra')}
            onLogout={handleLogout}
            onCreateBarraOrder={submitBarraOrder}
            activeBarraOrder={activeBarraOrder}
            onClearActiveBarraOrder={() => setActiveBarraOrder(null)}
            onGoToAdmin={() => setView('admin')}
          />
        ) : (
          <AdminCrmView
            authUser={authUser}
            authStatus={authStatus}
            orders={adminOrders}
            printJobs={printJobs}
            metrics={metrics}
            breads={breads}
            menuItems={menuItems}
            toppings={toppings}
            settings={settings}
            autoPrintEnabled={autoPrintEnabled}
            soundEnabled={soundEnabled}
            latestAutoPrintJob={latestAutoPrintJob}
            onClearLatestAutoPrint={() => setLatestAutoPrintJob(null)}
            onToggleAutoPrint={() => setAutoPrintEnabled((v) => !v)}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onSetupInitial={handleSetupInitial}
            onLoginAdmin={(pass) => handleLogin('admin', pass, 'admin')}
            onLogout={handleLogout}
            onConfirmPayment={async (orderId, action) => {
              const res = await apiFetch<{ order: Order; printJob: PrintJob | null }>(
                `/api/admin/orders/${orderId}/payment`,
                {
                  method: 'PATCH',
                  body: JSON.stringify({ action }),
                }
              );
              setAdminOrders((prev) =>
                prev.map((o) => (o.id === res.order.id ? res.order : o))
              );
              if (res.printJob) {
                setPrintJobs((prev) =>
                  prev.some((j) => j.id === res.printJob!.id)
                    ? prev
                    : [res.printJob!, ...prev]
                );
                setLatestAutoPrintJob(res.printJob);
                setGlobalPrintJob(res.printJob);
              }
              void loadAdminData();
            }}
            onUpdateStatus={async (orderId, status: OrderStatus) => {
              const updated = await apiFetch<Order>(
                `/api/admin/orders/${orderId}/status`,
                {
                  method: 'PATCH',
                  body: JSON.stringify({ status }),
                }
              );
              setAdminOrders((prev) =>
                prev.map((o) => (o.id === updated.id ? updated : o))
              );
            }}
            onReprintOrder={async (orderId) => {
              const res = await apiFetch<{ order: Order; printJob: PrintJob }>(
                `/api/admin/orders/${orderId}/reprint`,
                { method: 'POST' }
              );
              setAdminOrders((prev) =>
                prev.map((o) => (o.id === res.order.id ? res.order : o))
              );
              setPrintJobs((prev) => [res.printJob, ...prev]);
              setLatestAutoPrintJob(res.printJob);
              setGlobalPrintJob(res.printJob);
            }}
            onAckPrintJob={async (jobId) => {
              const acked = await apiFetch<PrintJob>(
                `/api/admin/print-jobs/${jobId}/ack`,
                { method: 'PATCH' }
              );
              setPrintJobs((prev) =>
                prev.map((j) => (j.id === acked.id ? acked : j))
              );
            }}
            onUpdateMenuItem={async (id, patch) => {
              await apiFetch(`/api/admin/menu/item/${id}`, {
                method: 'PUT',
                body: JSON.stringify(patch),
              });
              await loadCatalog();
            }}
            onAddMenuItem={async (input) => {
              await apiFetch('/api/admin/menu/item', {
                method: 'POST',
                body: JSON.stringify(input),
              });
              await loadCatalog();
            }}
            onUpdateTopping={async (id, patch) => {
              await apiFetch(`/api/admin/menu/topping/${id}`, {
                method: 'PUT',
                body: JSON.stringify(patch),
              });
              await loadCatalog();
            }}
            onAddTopping={async (input) => {
              await apiFetch('/api/admin/menu/topping', {
                method: 'POST',
                body: JSON.stringify(input),
              });
              await loadCatalog();
            }}
            onUpdateBread={async (id, patch) => {
              await apiFetch(`/api/admin/menu/bread/${id}`, {
                method: 'PUT',
                body: JSON.stringify(patch),
              });
              await loadCatalog();
            }}
            onUpdateSettings={async (patch) => {
              await apiFetch('/api/admin/settings', {
                method: 'PUT',
                body: JSON.stringify(patch),
              });
              await loadCatalog();
            }}
            onSetBarraPassword={async (password) => {
              await apiFetch('/api/admin/barra-password', {
                method: 'PUT',
                body: JSON.stringify({ password }),
              });
              await loadAuthStatus();
            }}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#0D4D2C]/20 bg-[#FBF7EC] py-4 px-4 text-center text-xs text-[#575247]">
        <span>El Refugio de Sandwich y Focaccias</span>
        <span aria-hidden="true"> · </span>
        <span>Pedidos online, barra en local y comandera térmica</span>
      </footer>

      {/* Remote Customer Cart & Checkout Drawer */}
      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        settings={settings}
        authUser={authUser}
        customerHistory={customerHistory}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onReorderPastOrder={reorderPastOrder}
        onLoginCustomer={(id, pass) => handleLogin(id, pass, 'customer')}
        onRegisterCustomer={handleRegisterCustomer}
        onLogout={handleLogout}
        onSubmitOrder={submitRemoteOrder}
        onOrderCreated={(order) => setTrackedOrder(order)}
      />

      {/* Live Remote Order Tracking Modal */}
      {trackedOrder && (
        <OrderTrackingModal
          order={trackedOrder}
          settings={settings}
          onClose={() => setTrackedOrder(null)}
        />
      )}
    </div>
  );
}

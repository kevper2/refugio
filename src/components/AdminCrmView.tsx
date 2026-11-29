import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  DollarSign,
  LogOut,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Settings,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AuthStatus,
  AuthUser,
  BreadOption,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
  PrintJob,
  SalesMetrics,
  StoreSettings,
  ToppingCategory,
  ToppingItem,
} from '../types.ts';
import { formatARS, formatDateTimeAR } from '../utils/format.ts';
import { ComanderaStation } from './ComanderaStation.tsx';

type AdminTab = 'board' | 'comandera' | 'metrics' | 'pricing';
type OrderFilter = 'pending_payment' | 'preparing' | 'ready' | 'history' | 'all';

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  sandwiches_frios: 'Sándwiches Fríos',
  sandwiches_calientes: 'Sándwiches Calientes',
  clasicos: 'Clásicos Completos',
  al_plato: 'Al Plato',
  pizzetas: 'Pizzetas',
  papas: 'Papas',
  bebidas: 'Bebidas',
};

interface AdminCrmViewProps {
  authUser: AuthUser | null;
  authStatus: AuthStatus;
  orders: Order[];
  printJobs: PrintJob[];
  metrics: SalesMetrics | null;
  breads: BreadOption[];
  menuItems: MenuItem[];
  toppings: ToppingItem[];
  settings: StoreSettings;
  autoPrintEnabled: boolean;
  soundEnabled: boolean;
  latestAutoPrintJob: PrintJob | null;
  onClearLatestAutoPrint: () => void;
  onToggleAutoPrint: () => void;
  onToggleSound: () => void;
  onSetupInitial: (adminPass: string, barraPass?: string) => Promise<void>;
  onLoginAdmin: (password: string) => Promise<void>;
  onLogout: () => void;
  onConfirmPayment: (orderId: string, action: 'confirm' | 'reject') => Promise<void>;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onReprintOrder: (orderId: string) => Promise<void>;
  onAckPrintJob: (jobId: string) => Promise<void>;
  onUpdateMenuItem: (
    id: string,
    patch: Partial<Pick<MenuItem, 'name' | 'description' | 'price' | 'available'>>
  ) => Promise<void>;
  onAddMenuItem: (input: Omit<MenuItem, 'id' | 'sortOrder'>) => Promise<void>;
  onUpdateTopping: (
    id: string,
    patch: Partial<Pick<ToppingItem, 'name' | 'price' | 'available'>>
  ) => Promise<void>;
  onAddTopping: (input: Omit<ToppingItem, 'id'>) => Promise<void>;
  onUpdateBread: (
    id: string,
    patch: Partial<Pick<BreadOption, 'extraPrice' | 'customBasePrice' | 'available'>>
  ) => Promise<void>;
  onUpdateSettings: (patch: Partial<StoreSettings>) => Promise<void>;
  onSetBarraPassword: (password: string) => Promise<void>;
}

export function AdminCrmView({
  authUser,
  authStatus,
  orders,
  printJobs,
  metrics,
  breads,
  menuItems,
  toppings,
  settings,
  autoPrintEnabled,
  soundEnabled,
  latestAutoPrintJob,
  onClearLatestAutoPrint,
  onToggleAutoPrint,
  onToggleSound,
  onSetupInitial,
  onLoginAdmin,
  onLogout,
  onConfirmPayment,
  onUpdateStatus,
  onReprintOrder,
  onAckPrintJob,
  onUpdateMenuItem,
  onAddMenuItem,
  onUpdateTopping,
  onAddTopping,
  onUpdateBread,
  onUpdateSettings,
  onSetBarraPassword,
}: AdminCrmViewProps) {
  const [setupAdminPass, setSetupAdminPass] = useState('');
  const [setupBarraPass, setSetupBarraPass] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('board');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('pending_payment');
  const [searchQuery, setSearchQuery] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Price editing local buffers
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [toppingPriceEdits, setToppingPriceEdits] = useState<Record<string, string>>({});
  const [breadBaseEdits, setBreadBaseEdits] = useState<Record<string, string>>({});
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);
  const [newBarraPass, setNewBarraPass] = useState('');

  React.useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  // Add menu item form
  const [newItemName, setNewItemName] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemCat, setNewItemCat] = useState<MenuCategory>('sandwiches_frios');
  const [newItemPrice, setNewItemPrice] = useState('');

  // Add topping form
  const [newTopName, setNewTopName] = useState('');
  const [newTopCat, setNewTopCat] = useState<ToppingCategory>('vegetal');
  const [newTopPrice, setNewTopPrice] = useState('');

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2400);
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter === 'pending_payment' && o.status !== 'pending_payment') return false;
      if (orderFilter === 'preparing' && o.status !== 'preparing') return false;
      if (orderFilter === 'ready' && o.status !== 'ready') return false;
      if (
        orderFilter === 'history' &&
        o.status !== 'delivered' &&
        o.status !== 'cancelled'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        o.code.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        (o.customer.phone ?? '').toLowerCase().includes(q) ||
        (o.customer.transferReference ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, searchQuery]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const list = metrics?.customers ?? [];
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [metrics?.customers, customerSearch]);

  // Auth Gate: First-run setup or Admin login
  if (authUser?.role !== 'admin') {
    const handleSetup = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError(null);
      setAuthBusy(true);
      try {
        await onSetupInitial(setupAdminPass, setupBarraPass || undefined);
      } catch (err) {
        setAuthError((err as Error).message);
      } finally {
        setAuthBusy(false);
      }
    };

    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError(null);
      setAuthBusy(true);
      try {
        await onLoginAdmin(loginPass);
        setLoginPass('');
      } catch (err) {
        setAuthError((err as Error).message);
      } finally {
        setAuthBusy(false);
      }
    };

    return (
      <div className="max-w-md mx-auto py-12 px-4">
        <div className="rounded-2xl border-2 border-[#0D4D2C] bg-[#FBF7EC] p-6 sm:p-8 space-y-5">
          {!authStatus.adminConfigured ? (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-extrabold text-[#0D4D2C] uppercase">
                  Configuración Inicial
                </h2>
                <p className="text-sm text-[#575247]">
                  Creá por única vez las claves para entrar al <strong>Admin CRM</strong> y a la tablet de <strong>Barra</strong>.
                </p>
              </div>
              <form onSubmit={handleSetup} className="space-y-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase text-[#575247]">
                    Clave de Administrador *
                  </span>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={setupAdminPass}
                    onChange={(e) => setSetupAdminPass(e.target.value)}
                    placeholder="Mínimo 4 caracteres"
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold uppercase text-[#575247]">
                    Clave para Tablet &quot;barra&quot; (opcional, recomendado)
                  </span>
                  <input
                    type="password"
                    minLength={4}
                    value={setupBarraPass}
                    onChange={(e) => setSetupBarraPass(e.target.value)}
                    placeholder="Ej: clave rápida para el mostrador"
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                  />
                </label>
                {authError && (
                  <p className="text-xs font-semibold text-[#BA1F16]">{authError}</p>
                )}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 px-4 rounded-xl bg-[#0D4D2C] text-[#FBF7EC] font-bold text-sm hover:bg-[#09371f] min-h-[46px]"
                >
                  {authBusy ? 'Guardando...' : 'Guardar Claves y Entrar al CRM'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="space-y-1 text-center">
                <h2 className="font-display text-2xl font-extrabold text-[#0D4D2C] uppercase">
                  Admin CRM · El Refugio
                </h2>
                <p className="text-sm text-[#575247]">
                  Ingresá tu clave de administrador para gestionar pedidos, pagos, comandera y precios.
                </p>
              </div>
              <form onSubmit={handleLogin} className="space-y-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase text-[#575247]">Usuario</span>
                  <input
                    type="text"
                    value="admin"
                    readOnly
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/25 bg-[#F6F0DF] font-mono-tabular text-sm font-bold text-[#0D4D2C]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold uppercase text-[#575247]">Clave</span>
                  <input
                    type="password"
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Ingresá la clave de admin"
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                  />
                </label>
                {authError && (
                  <p className="text-xs font-semibold text-[#BA1F16]">{authError}</p>
                )}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-bold text-sm hover:bg-[#93160F] min-h-[46px]"
                >
                  {authBusy ? 'Verificando...' : 'Ingresar al Panel'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  const pendingVerificationCount = orders.filter(
    (o) => o.paymentStatus === 'pending' && o.status !== 'cancelled'
  ).length;
  const preparingCount = orders.filter((o) => o.status === 'preparing').length;
  const readyCount = orders.filter((o) => o.status === 'ready').length;
  const queuedPrintsCount = printJobs.filter((j) => j.status === 'queued').length;

  const handlePaymentAction = async (orderId: string, action: 'confirm' | 'reject') => {
    setBusyOrderId(orderId);
    try {
      await onConfirmPayment(orderId, action);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleStatusAction = async (orderId: string, status: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      await onUpdateStatus(orderId, status);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Admin Workspace Toolbar */}
      <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('board')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors min-h-[40px] whitespace-nowrap flex items-center gap-2 ${
              tab === 'board'
                ? 'bg-[#0D4D2C] text-[#FBF7EC]'
                : 'bg-[#F6F0DF] text-[#1C1B18] hover:bg-[#0D4D2C]/10'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            <span>
              Tablero en Vivo ({pendingVerificationCount > 0 ? `${pendingVerificationCount} por verificar` : orders.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('comandera')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors min-h-[40px] whitespace-nowrap flex items-center gap-2 ${
              tab === 'comandera'
                ? 'bg-[#0D4D2C] text-[#FBF7EC]'
                : 'bg-[#F6F0DF] text-[#1C1B18] hover:bg-[#0D4D2C]/10'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>
              Comandera {queuedPrintsCount > 0 ? `(${queuedPrintsCount} en cola)` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('metrics')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors min-h-[40px] whitespace-nowrap flex items-center gap-2 ${
              tab === 'metrics'
                ? 'bg-[#0D4D2C] text-[#FBF7EC]'
                : 'bg-[#F6F0DF] text-[#1C1B18] hover:bg-[#0D4D2C]/10'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Métricas y CRM</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('pricing')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors min-h-[40px] whitespace-nowrap flex items-center gap-2 ${
              tab === 'pricing'
                ? 'bg-[#0D4D2C] text-[#FBF7EC]'
                : 'bg-[#F6F0DF] text-[#1C1B18] hover:bg-[#0D4D2C]/10'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Precios y Config</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-3.5 py-2 rounded-lg border border-[#0D4D2C]/30 text-xs font-bold flex items-center gap-1.5 hover:bg-[#F6F0DF]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Cerrar Sesión</span>
        </button>
      </div>

      {savedToast && (
        <div className="rounded-xl border border-[#0D4D2C] bg-[#0D4D2C] text-[#FBF7EC] px-4 py-2.5 text-xs font-bold">
          {savedToast}
        </div>
      )}

      {/* TAB 1: LIVE ORDER BOARD & BANK TRANSFER VERIFICATION */}
      {tab === 'board' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 bg-[#FBF7EC] p-1 rounded-xl border border-[#0D4D2C]/20">
              {(
                [
                  ['pending_payment', `Por Verificar (${pendingVerificationCount})`],
                  ['preparing', `En Cocina (${preparingCount})`],
                  ['ready', `Listos (${readyCount})`],
                  ['history', 'Entregados / Cancelados'],
                  ['all', `Todos (${orders.length})`],
                ] as Array<[OrderFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOrderFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    orderFilter === key
                      ? 'bg-[#BA1F16] text-[#FBF7EC]'
                      : 'text-[#1C1B18] hover:bg-[#F6F0DF]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#575247] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar pedido, cliente o ref..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0D4D2C]/25 bg-[#FBF7EC] text-xs"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-[#0D4D2C]/20 bg-[#FBF7EC] p-10 text-center space-y-2">
              <p className="font-display text-lg font-bold text-[#0D4D2C]">
                No hay pedidos en esta vista
              </p>
              <p className="text-xs text-[#575247]">
                Los nuevos pedidos realizados desde WhatsApp/Web o desde la tablet de Barra aparecen automáticamente aquí en tiempo real.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border-2 border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#575247]">
                          <span className="font-mono-tabular text-base font-extrabold text-[#BA1F16]">
                            {order.code}
                          </span>
                          <span>·</span>
                          <span className="font-bold text-[#0D4D2C]">
                            {order.channel === 'barra' ? 'BARRA LOCAL' : 'WHATSAPP / WEB'}
                          </span>
                          <span>·</span>
                          <span>{formatDateTimeAR(order.createdAt)}</span>
                        </div>
                        <div className="font-bold text-sm text-[#1C1B18] mt-1">
                          {order.customer.name}
                          {order.customer.phone ? ` · ${order.customer.phone}` : ''}
                          {order.customer.email ? ` · ${order.customer.email}` : ''}
                        </div>
                        {order.customer.address && (
                          <div className="text-xs text-[#575247]">
                            Envío: {order.customer.address}
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="font-mono-tabular text-lg font-extrabold text-[#0D4D2C]">
                          {formatARS(order.total)}
                        </div>
                        <div className="text-[11px] font-bold text-[#575247]">
                          {order.paymentStatus === 'confirmed'
                            ? 'Pago Confirmado'
                            : order.paymentStatus === 'rejected'
                            ? 'Pago Rechazado'
                            : 'Verificar Transferencia'}
                        </div>
                      </div>
                    </div>

                    {order.customer.transferReference && (
                      <div className="rounded-lg bg-[#F6F0DF] border border-[#0D4D2C]/15 px-3 py-1.5 text-xs">
                        Ref. transferencia:{' '}
                        <strong className="font-mono-tabular">
                          {order.customer.transferReference}
                        </strong>
                      </div>
                    )}

                    {/* Items */}
                    <div className="border-t border-b border-[#0D4D2C]/15 py-2.5 space-y-1.5 text-xs">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2">
                          <div>
                            <span className="font-bold">
                              {item.quantity}x {item.name}
                            </span>
                            {item.breadName && (
                              <span className="text-[#575247]">
                                {' '}
                                ({item.breadName}
                                {item.breadVariant ? ` · ${item.breadVariant}` : ''})
                              </span>
                            )}
                            {item.toppings.length > 0 && (
                              <div className="text-[#575247] pl-3">
                                + {item.toppings.map((t) => t.name).join(', ')}
                              </div>
                            )}
                            {item.notes && (
                              <div className="text-[#BA1F16] font-semibold pl-3">
                                Nota: {item.notes}
                              </div>
                            )}
                          </div>
                          <span className="font-mono-tabular font-semibold shrink-0">
                            {formatARS(item.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.notes && (
                      <p className="text-xs font-semibold text-[#BA1F16]">
                        Obs: {order.notes}
                      </p>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {order.paymentStatus === 'pending' && order.status !== 'cancelled' ? (
                      <>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => void handlePaymentAction(order.id, 'confirm')}
                          className="flex-1 py-2.5 px-4 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#09371f] min-h-[42px]"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Confirmar Transferencia e Imprimir</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => void handlePaymentAction(order.id, 'reject')}
                          className="py-2.5 px-3 rounded-lg border border-[#BA1F16]/40 text-[#BA1F16] text-xs font-bold flex items-center gap-1 hover:bg-[#BA1F16]/10 min-h-[42px]"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Rechazar</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 w-full">
                        {order.status === 'preparing' && (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleStatusAction(order.id, 'ready')}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#BA1F16] text-[#FBF7EC] text-xs font-bold hover:bg-[#93160F] min-h-[40px]"
                          >
                            Marcar Listo
                          </button>
                        )}
                        {order.status === 'ready' && (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleStatusAction(order.id, 'delivered')}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold hover:bg-[#09371f] min-h-[40px]"
                          >
                            Marcar Entregado
                          </button>
                        )}
                        {order.paymentStatus === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => void onReprintOrder(order.id)}
                            className="py-2 px-3 rounded-lg border border-[#0D4D2C]/30 bg-[#F6F0DF] text-xs font-bold flex items-center gap-1.5 hover:border-[#0D4D2C] min-h-[40px]"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Reimprimir ({order.printedCount})</span>
                          </button>
                        )}
                        {order.customer.phone && (
                          <a
                            href={`https://wa.me/${order.customer.phone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-3 rounded-lg border border-[#0D4D2C]/30 text-xs font-bold text-[#0D4D2C] flex items-center gap-1 hover:bg-[#F6F0DF] min-h-[40px]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMANDERA */}
      {tab === 'comandera' && (
        <ComanderaStation
          printJobs={printJobs}
          autoPrintEnabled={autoPrintEnabled}
          soundEnabled={soundEnabled}
          onToggleAutoPrint={onToggleAutoPrint}
          onToggleSound={onToggleSound}
          onAckPrintJob={onAckPrintJob}
          latestAutoPrintJob={latestAutoPrintJob}
          onClearLatestAutoPrint={onClearLatestAutoPrint}
        />
      )}

      {/* TAB 3: SALES METRICS & CUSTOMER CRM */}
      {tab === 'metrics' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#575247]">
                <span>Ingresos Confirmados</span>
                <DollarSign className="w-4 h-4 text-[#0D4D2C]" />
              </div>
              <div className="font-mono-tabular text-2xl font-extrabold text-[#0D4D2C] mt-2">
                {formatARS(metrics?.totalRevenueConfirmed ?? 0)}
              </div>
              <div className="text-xs text-[#575247] mt-1">
                {metrics?.confirmedOrdersCount ?? 0} pedidos acreditados
              </div>
            </div>

            <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#575247]">
                <span>Ventas de Hoy</span>
                <TrendingUp className="w-4 h-4 text-[#BA1F16]" />
              </div>
              <div className="font-mono-tabular text-2xl font-extrabold text-[#BA1F16] mt-2">
                {formatARS(metrics?.todayRevenueConfirmed ?? 0)}
              </div>
              <div className="text-xs text-[#575247] mt-1">
                Solo transferencias confirmadas
              </div>
            </div>

            <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#575247]">
                <span>Ticket Promedio</span>
                <Users className="w-4 h-4 text-[#0D4D2C]" />
              </div>
              <div className="font-mono-tabular text-2xl font-extrabold text-[#1C1B18] mt-2">
                {formatARS(metrics?.averageTicket ?? 0)}
              </div>
              <div className="text-xs text-[#575247] mt-1">
                Barra: {metrics?.byChannel.barra.count ?? 0} · Web/WA:{' '}
                {metrics?.byChannel.whatsapp_web.count ?? 0}
              </div>
            </div>

            <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#575247]">
                <span>Pagos por Verificar</span>
                <Clock className="w-4 h-4 text-[#BA1F16]" />
              </div>
              <div className="font-mono-tabular text-2xl font-extrabold text-[#BA1F16] mt-2">
                {metrics?.pendingPaymentCount ?? 0}
              </div>
              <div className="text-xs text-[#575247] mt-1">
                Esperando confirmación bancaria
              </div>
            </div>
          </div>

          {/* 7-day Revenue + Top Items & Toppings */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-4">
              <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
                Facturación Últimos 7 Días
              </h3>
              <div className="space-y-2.5">
                {(() => {
                  const days = metrics?.dailyRevenue ?? [];
                  const maxRev = Math.max(1, ...days.map((d) => d.revenue));
                  return days.map((d) => (
                    <div key={d.date} className="flex items-center gap-3 text-xs">
                      <span className="w-20 font-medium text-[#575247] shrink-0">
                        {d.label}
                      </span>
                      <div className="flex-1 h-6 rounded bg-[#F6F0DF] overflow-hidden">
                        <div
                          className="h-full bg-[#0D4D2C] transition-all"
                          style={{ width: `${Math.round((d.revenue / maxRev) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular font-bold w-24 text-right">
                        {formatARS(d.revenue)}
                      </span>
                    </div>
                  ));
                })()}
              </div>
            </div>

            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-3">
                <h3 className="font-display font-bold text-sm text-[#0D4D2C] uppercase">
                  Productos Más Vendidos
                </h3>
                {(metrics?.topItems ?? []).length === 0 ? (
                  <p className="text-xs text-[#575247]">Sin ventas confirmadas aún.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {metrics?.topItems.map((it) => (
                      <div
                        key={it.name}
                        className="flex items-center justify-between border-b border-[#0D4D2C]/10 pb-1.5"
                      >
                        <span className="font-semibold truncate pr-2">{it.name}</span>
                        <span className="font-mono-tabular font-bold text-[#BA1F16] shrink-0">
                          {it.quantity} u.
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-3">
                <h3 className="font-display font-bold text-sm text-[#0D4D2C] uppercase">
                  Toppings Más Pedidos
                </h3>
                {(metrics?.topToppings ?? []).length === 0 ? (
                  <p className="text-xs text-[#575247]">Sin toppings extras registrados.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {metrics?.topToppings.map((tp) => (
                      <div
                        key={tp.name}
                        className="flex items-center justify-between border-b border-[#0D4D2C]/10 pb-1.5"
                      >
                        <span className="font-semibold truncate pr-2">{tp.name}</span>
                        <span className="font-mono-tabular font-bold text-[#0D4D2C] shrink-0">
                          {tp.count}x
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* CRM Customer Directory */}
          <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#0D4D2C]/15 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
                  CRM de Clientes ({filteredCustomers.length})
                </h3>
                <p className="text-xs text-[#575247]">
                  Clientes remotos por WhatsApp/Web, historial frecuente y contacto directo.
                </p>
              </div>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Buscar cliente por nombre, mail o teléfono..."
                className="px-3 py-2 rounded-lg border border-[#0D4D2C]/25 bg-white text-xs w-full sm:w-72"
              />
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#575247]">
                Todavía no hay clientes registrados o con pedidos remotos.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F0DF] border-b border-[#0D4D2C]/15 text-[#575247] uppercase">
                    <tr>
                      <th className="py-2.5 px-4">Cliente</th>
                      <th className="py-2.5 px-4">WhatsApp</th>
                      <th className="py-2.5 px-4">Email</th>
                      <th className="py-2.5 px-4 text-right">Pedidos</th>
                      <th className="py-2.5 px-4 text-right">Total Gastado</th>
                      <th className="py-2.5 px-4">Favoritos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0D4D2C]/10">
                    {filteredCustomers.map((c) => (
                      <tr key={c.key} className="hover:bg-[#F6F0DF]/50">
                        <td className="py-2.5 px-4 font-bold text-[#1C1B18]">
                          {c.name}
                          {c.registered && (
                            <span className="ml-2 text-[11px] font-normal text-[#0D4D2C]">
                              (Cuenta)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular">{c.phone || '—'}</td>
                        <td className="py-2.5 px-4">{c.email || '—'}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                          {c.orderCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-[#0D4D2C]">
                          {formatARS(c.totalSpent)}
                        </td>
                        <td className="py-2.5 px-4 text-[#575247]">
                          {c.favoriteItems.join(', ') || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PRICE EDITOR & STORE CONFIG */}
      {tab === 'pricing' && (
        <div className="space-y-8">
          {/* Store Bank Transfer & Barra Access Config */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-4">
              <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
                Datos de Transferencia Bancaria y WhatsApp
              </h3>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-[#575247]">Alias Bancario / MP</span>
                  <input
                    type="text"
                    value={settingsForm.bankAlias}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, bankAlias: e.target.value }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#575247]">CBU / CVU</span>
                  <input
                    type="text"
                    value={settingsForm.bankCbu}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, bankCbu: e.target.value }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#575247]">Banco / Billetera</span>
                  <input
                    type="text"
                    value={settingsForm.bankName}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, bankName: e.target.value }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#575247]">Titular</span>
                  <input
                    type="text"
                    value={settingsForm.bankHolder}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, bankHolder: e.target.value }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#575247]">
                    WhatsApp del Local (ej: 54911...)
                  </span>
                  <input
                    type="text"
                    value={settingsForm.whatsappPhone}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, whatsappPhone: e.target.value }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#575247]">Costo de Envío ($)</span>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.deliveryFee}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        deliveryFee: Number(e.target.value) || 0,
                      }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateSettings(settingsForm);
                  flashSaved('Datos bancarios y de WhatsApp actualizados.');
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold hover:bg-[#09371f]"
              >
                Guardar Configuración
              </button>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-4">
              <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
                Usuario Tablet &quot;barra&quot;
              </h3>
              <p className="text-xs text-[#575247]">
                Definí o cambiá la clave de acceso para la tablet del local (usuario: <strong>barra</strong>).
              </p>
              <input
                type="password"
                minLength={4}
                value={newBarraPass}
                onChange={(e) => setNewBarraPass(e.target.value)}
                placeholder="Nueva clave de barra (mín. 4 car.)"
                className="w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
              />
              <button
                type="button"
                disabled={newBarraPass.trim().length < 4}
                onClick={async () => {
                  await onSetBarraPassword(newBarraPass.trim());
                  setNewBarraPass('');
                  flashSaved('Clave de tablet "barra" actualizada.');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] text-xs font-bold disabled:opacity-45"
              >
                Actualizar Clave Barra
              </button>
            </div>
          </div>

          {/* Breads Prices */}
          <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
              Precios Base de Pan (Sándwich Personalizado)
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {breads.map((b) => {
                const draftVal = breadBaseEdits[b.id] ?? String(b.customBasePrice);
                return (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-[#F6F0DF] border border-[#0D4D2C]/15 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-display font-bold text-sm text-[#BA1F16]">
                        {b.name}
                      </div>
                      <div className="text-xs text-[#575247]">{b.subtitle}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={draftVal}
                        onChange={(e) =>
                          setBreadBaseEdits((prev) => ({
                            ...prev,
                            [b.id]: e.target.value,
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular text-xs text-right"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateBread(b.id, {
                            customBasePrice: Number(draftVal) || 0,
                          });
                          flashSaved(`Precio base de ${b.name} actualizado.`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Menu Items Fast Price Editor */}
          <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
                Actualización Rápida de Precios del Menú
              </h3>
              <span className="text-xs text-[#575247]">
                Los cambios impactan en tiempo real en la web y en la tablet de barra.
              </span>
            </div>

            {(Object.keys(CATEGORY_LABELS) as MenuCategory[]).map((catKey) => {
              const catItems = menuItems.filter((m) => m.category === catKey);
              if (catItems.length === 0) return null;
              return (
                <div key={catKey} className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#BA1F16] border-b border-[#0D4D2C]/15 pb-1">
                    {CATEGORY_LABELS[catKey]}
                  </h4>
                  <div className="divide-y divide-[#0D4D2C]/10">
                    {catItems.map((item) => {
                      const val = priceEdits[item.id] ?? String(item.price);
                      return (
                        <div
                          key={item.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-[200px] flex-1">
                            <div className="font-bold text-sm text-[#1C1B18]">
                              {item.name}
                            </div>
                            <div className="text-xs text-[#575247]">{item.description}</div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateMenuItem(item.id, {
                                  available: !item.available,
                                })
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                                item.available
                                  ? 'border-[#0D4D2C]/30 bg-[#F6F0DF] text-[#0D4D2C]'
                                  : 'border-[#BA1F16] bg-[#BA1F16]/10 text-[#BA1F16]'
                              }`}
                            >
                              {item.available ? 'Disponible' : 'Pausado'}
                            </button>

                            <input
                              type="number"
                              min={0}
                              value={val}
                              onChange={(e) =>
                                setPriceEdits((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="w-24 px-2.5 py-1.5 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular text-xs text-right"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateMenuItem(item.id, {
                                  price: Number(val) || 0,
                                });
                                flashSaved(`Precio de ${item.name} actualizado.`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold hover:bg-[#09371f]"
                            >
                              Guardar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Add new menu item */}
            <div className="border-t border-[#0D4D2C]/20 pt-4 space-y-3">
              <h4 className="font-display font-bold text-sm text-[#0D4D2C] flex items-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>Agregar Nuevo Producto al Menú</span>
              </h4>
              <div className="grid sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Nombre (ej: NAHUEL)"
                  className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
                />
                <input
                  type="text"
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="Ingredientes / descripción"
                  className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
                />
                <select
                  value={newItemCat}
                  onChange={(e) => setNewItemCat(e.target.value as MenuCategory)}
                  className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
                >
                  {(Object.keys(CATEGORY_LABELS) as MenuCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    placeholder="Precio $"
                    className="w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular text-xs"
                  />
                  <button
                    type="button"
                    disabled={!newItemName.trim() || !newItemPrice}
                    onClick={async () => {
                      await onAddMenuItem({
                        name: newItemName.trim(),
                        description: newItemDesc.trim(),
                        category: newItemCat,
                        price: Number(newItemPrice) || 0,
                        supportsBread:
                          newItemCat === 'sandwiches_frios' ||
                          newItemCat === 'sandwiches_calientes' ||
                          newItemCat === 'clasicos',
                        supportsExtras: newItemCat !== 'bebidas',
                        available: true,
                      });
                      setNewItemName('');
                      setNewItemDesc('');
                      setNewItemPrice('');
                      flashSaved('Nuevo producto agregado al menú.');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#BA1F16] text-[#FBF7EC] text-xs font-bold shrink-0 disabled:opacity-45"
                  >
                    Agregar
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Toppings Fast Price Editor */}
          <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
              Precios de Toppings e Ingredientes Adicionales
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {toppings.map((t) => {
                const val = toppingPriceEdits[t.id] ?? String(t.price);
                return (
                  <div
                    key={t.id}
                    className="p-3 rounded-xl bg-[#F6F0DF] border border-[#0D4D2C]/15 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-[#1C1B18] truncate">
                        {t.name}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateTopping(t.id, { available: !t.available })
                        }
                        className={`text-[11px] font-bold underline ${
                          t.available ? 'text-[#0D4D2C]' : 'text-[#BA1F16]'
                        }`}
                      >
                        {t.available ? 'Disponible' : 'Pausado'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={0}
                        value={val}
                        onChange={(e) =>
                          setToppingPriceEdits((prev) => ({
                            ...prev,
                            [t.id]: e.target.value,
                          }))
                        }
                        className="w-20 px-2 py-1 rounded border border-[#0D4D2C]/30 bg-white font-mono-tabular text-xs text-right"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateTopping(t.id, { price: Number(val) || 0 });
                          flashSaved(`Precio de ${t.name} actualizado.`);
                        }}
                        className="px-2.5 py-1 rounded bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#0D4D2C]/20 pt-4 flex flex-wrap gap-2.5 items-center">
              <input
                type="text"
                value={newTopName}
                onChange={(e) => setNewTopName(e.target.value)}
                placeholder="Nuevo ingrediente / topping"
                className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs flex-1 min-w-[180px]"
              />
              <select
                value={newTopCat}
                onChange={(e) => setNewTopCat(e.target.value as ToppingCategory)}
                className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
              >
                <option value="proteina">Proteína</option>
                <option value="queso">Queso</option>
                <option value="vegetal">Vegetal / Topping</option>
                <option value="salsa">Salsa / Aderezo</option>
              </select>
              <input
                type="number"
                min={0}
                value={newTopPrice}
                onChange={(e) => setNewTopPrice(e.target.value)}
                placeholder="Precio $"
                className="w-28 px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white font-mono-tabular text-xs"
              />
              <button
                type="button"
                disabled={!newTopName.trim() || !newTopPrice}
                onClick={async () => {
                  await onAddTopping({
                    name: newTopName.trim(),
                    category: newTopCat,
                    price: Number(newTopPrice) || 0,
                    available: true,
                  });
                  setNewTopName('');
                  setNewTopPrice('');
                  flashSaved('Nuevo topping agregado.');
                }}
                className="px-4 py-2 rounded-lg bg-[#BA1F16] text-[#FBF7EC] text-xs font-bold disabled:opacity-45"
              >
                + Sumar Topping
              </button>
            </div>
          </div>
        </div>
      )}

      {tab !== 'comandera' && latestAutoPrintJob && (
        <div className="hidden print:block" id="comandera-print-area">
          <div style={{ textAlign: 'center', marginBottom: '8px' }}>
            <strong>EL REFUGIO</strong>
            <div>de sandwich y focaccias</div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', marginTop: '4px' }}>
              {latestAutoPrintJob.ticketPayload.code}
            </div>
            <div>{latestAutoPrintJob.ticketPayload.channelLabel}</div>
            <div>{latestAutoPrintJob.ticketPayload.deliveryLabel}</div>
          </div>
          <div>FECHA: {formatDateTimeAR(latestAutoPrintJob.ticketPayload.createdAt)}</div>
          <div>CLIENTE: {latestAutoPrintJob.ticketPayload.customerName}</div>
          {latestAutoPrintJob.ticketPayload.customerPhone && (
            <div>TEL: {latestAutoPrintJob.ticketPayload.customerPhone}</div>
          )}
          {latestAutoPrintJob.ticketPayload.address && (
            <div>DIR: {latestAutoPrintJob.ticketPayload.address}</div>
          )}
          <hr />
          {latestAutoPrintJob.ticketPayload.items.map((item) => (
            <div key={item.id} style={{ marginBottom: '4px' }}>
              <div>
                <strong>
                  {item.quantity}x {item.name}
                </strong>{' '}
                — {formatARS(item.lineTotal)}
              </div>
              {item.breadName && (
                <div>
                  PAN: {item.breadName}
                  {item.breadVariant ? ` (${item.breadVariant})` : ''}
                </div>
              )}
              {item.toppings.map((t, i) => (
                <div key={i}>+ {t.name}</div>
              ))}
              {item.notes && <div>NOTA: {item.notes}</div>}
            </div>
          ))}
          <hr />
          <div>
            <strong>TOTAL: {formatARS(latestAutoPrintJob.ticketPayload.total)}</strong>
          </div>
          <div>PAGO: TRANSFERENCIA CONFIRMADA</div>
          {latestAutoPrintJob.ticketPayload.notes && (
            <div>OBS: {latestAutoPrintJob.ticketPayload.notes}</div>
          )}
        </div>
      )}
    </div>
  );
}

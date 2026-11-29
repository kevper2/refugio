import React, { useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  Minus,
  Plus,
  Sandwich,
  Trash2,
} from 'lucide-react';
import type {
  AuthStatus,
  AuthUser,
  BreadOption,
  CartItemDraft,
  MenuCategory,
  MenuItem,
  Order,
  StoreSettings,
  ToppingItem,
} from '../types.ts';
import { formatARS } from '../utils/format.ts';
import { CustomSandwichBuilder, SandwichExtrasModal } from './CustomSandwichBuilder.tsx';

const KIOSK_CATEGORIES: Array<{ key: MenuCategory | 'custom'; label: string }> = [
  { key: 'sandwiches_frios', label: 'Fríos' },
  { key: 'sandwiches_calientes', label: 'Calientes' },
  { key: 'custom', label: 'Armá el Tuyo' },
  { key: 'clasicos', label: 'Clásicos' },
  { key: 'al_plato', label: 'Al Plato' },
  { key: 'pizzetas', label: 'Pizzetas' },
  { key: 'papas', label: 'Papas' },
  { key: 'bebidas', label: 'Bebidas' },
];

interface BarraKioskViewProps {
  authUser: AuthUser | null;
  authStatus: AuthStatus;
  breads: BreadOption[];
  menuItems: MenuItem[];
  toppings: ToppingItem[];
  settings: StoreSettings;
  onLoginBarra: (password: string) => Promise<void>;
  onLogout: () => void;
  onCreateBarraOrder: (payload: {
    customerName: string;
    transferReference?: string;
    items: CartItemDraft[];
  }) => Promise<Order>;
  activeBarraOrder: Order | null;
  onClearActiveBarraOrder: () => void;
  onGoToAdmin: () => void;
}

export function BarraKioskView({
  authUser,
  authStatus,
  breads,
  menuItems,
  toppings,
  settings,
  onLoginBarra,
  onLogout,
  onCreateBarraOrder,
  activeBarraOrder,
  onClearActiveBarraOrder,
  onGoToAdmin,
}: BarraKioskViewProps) {
  const isBarraAuthorized =
    authUser?.role === 'barra' || authUser?.role === 'admin';

  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeCategory, setActiveCategory] = useState<MenuCategory | 'custom'>(
    'sandwiches_frios'
  );
  const availableBreads = breads.filter((b) => b.available);
  const [selectedBreadId, setSelectedBreadId] = useState(
    availableBreads[0]?.id ?? 'bread-focaccia'
  );
  const [cart, setCart] = useState<CartItemDraft[]>([]);
  const [customerLabel, setCustomerLabel] = useState('');
  const [transferRef, setTransferRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [extrasModalItem, setExtrasModalItem] = useState<MenuItem | null>(null);
  const [copiedAlias, setCopiedAlias] = useState(false);

  const handleBarraSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await onLoginBarra(password);
      setPassword('');
    } catch (err) {
      setLoginError((err as Error).message);
    } finally {
      setLoggingIn(false);
    }
  };

  if (!isBarraAuthorized) {
    return (
      <div className="max-w-md mx-auto py-12 px-4">
        <div className="rounded-2xl border-2 border-[#0D4D2C] bg-[#FBF7EC] p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <h2 className="font-display text-2xl font-extrabold text-[#BA1F16] uppercase">
              Tablet de Barra
            </h2>
            <p className="text-sm text-[#575247]">
              Ingresá con el usuario <strong className="text-[#0D4D2C]">barra</strong> para habilitar la interfaz simplificada del mostrador.
            </p>
          </div>

          {!authStatus.barraConfigured ? (
            <div className="rounded-xl border border-[#BA1F16]/40 bg-[#F6F0DF] p-4 space-y-3 text-sm">
              <p className="text-[#1C1B18]">
                Todavía no se configuró la clave del usuario <strong>barra</strong>. Configurala primero desde <strong>Admin CRM</strong>.
              </p>
              <button
                type="button"
                onClick={onGoToAdmin}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0D4D2C] text-[#FBF7EC] font-bold text-xs"
              >
                Ir a Admin CRM para configurarla
              </button>
            </div>
          ) : (
            <form onSubmit={handleBarraSignIn} className="space-y-4">
              <label className="block">
                <span className="text-xs font-bold uppercase text-[#575247]">Usuario</span>
                <input
                  type="text"
                  value="barra"
                  readOnly
                  className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/25 bg-[#F6F0DF] font-mono-tabular text-sm font-bold text-[#0D4D2C]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase text-[#575247]">
                  Clave de Barra
                </span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresá la clave de barra"
                  className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                />
              </label>
              {loginError && (
                <p className="text-xs font-semibold text-[#BA1F16]">{loginError}</p>
              )}
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-bold text-sm hover:bg-[#93160F] min-h-[46px]"
              >
                {loggingIn ? 'Ingresando...' : 'Activar Modo Barra'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Post-order confirmation screen on the counter tablet
  if (activeBarraOrder) {
    const copyAlias = async () => {
      try {
        await navigator.clipboard.writeText(settings.bankAlias);
        setCopiedAlias(true);
        setTimeout(() => setCopiedAlias(false), 1800);
      } catch {
        // ignore
      }
    };

    return (
      <div className="max-w-2xl mx-auto py-8 px-4">
        <div className="rounded-2xl border-2 border-[#0D4D2C] bg-[#FBF7EC] overflow-hidden">
          <div className="bg-[#0D4D2C] text-[#FBF7EC] px-6 py-5 flex items-center justify-between">
            <div>
              <span className="text-xs text-[#F6F0DF]/80">Pedido de Barra Registrado</span>
              <h2 className="font-display text-3xl font-extrabold font-mono-tabular">
                {activeBarraOrder.code}
              </h2>
            </div>
            <span className="font-mono-tabular text-2xl font-extrabold">
              {formatARS(activeBarraOrder.total)}
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div
              className={`p-4 rounded-xl border-2 ${
                activeBarraOrder.paymentStatus === 'confirmed'
                  ? 'border-[#0D4D2C] bg-[#0D4D2C]/10'
                  : 'border-[#BA1F16]/50 bg-[#F6F0DF]'
              }`}
            >
              <div className="font-display font-extrabold text-lg text-[#0D4D2C]">
                {activeBarraOrder.paymentStatus === 'confirmed'
                  ? '¡Transferencia confirmada! Tu pedido ya está en cocina'
                  : 'Transferí en este momento y avisá en caja'}
              </div>
              <p className="text-sm text-[#1C1B18] mt-1">
                {activeBarraOrder.paymentStatus === 'confirmed'
                  ? 'El ticket ya salió en la comandera. Te llamamos por tu nombre cuando esté listo.'
                  : 'Apenas verifiquemos el ingreso de la transferencia en caja, el ticket sale automáticamente en cocina.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#F6F0DF] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-[#575247]">
                  Datos para transferir
                </span>
                <button
                  type="button"
                  onClick={copyAlias}
                  className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold flex items-center gap-1.5"
                >
                  {copiedAlias ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAlias ? 'Alias Copiado' : 'Copiar Alias'}</span>
                </button>
              </div>
              <div className="text-lg font-mono-tabular font-extrabold text-[#BA1F16]">
                Alias: {settings.bankAlias}
              </div>
              <div className="text-xs text-[#1C1B18]">
                {settings.bankName} · Titular: {settings.bankHolder} · CBU: {settings.bankCbu}
              </div>
            </div>

            <div className="space-y-1.5 text-sm border-t border-[#0D4D2C]/15 pt-4">
              {activeBarraOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span>
                    {it.quantity}x {it.name}
                    {it.breadName ? ` (${it.breadName})` : ''}
                  </span>
                  <span className="font-mono-tabular font-bold">{formatARS(it.lineTotal)}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onClearActiveBarraOrder();
                setCart([]);
                setCustomerLabel('');
                setTransferRef('');
              }}
              className="w-full py-4 px-6 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-display text-lg font-extrabold hover:bg-[#93160F] transition-colors"
            >
              Tomar Nuevo Pedido
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentBread =
    availableBreads.find((b) => b.id === selectedBreadId) ?? availableBreads[0];

  const addQuickItem = (item: MenuItem) => {
    const breadExtra = item.supportsBread ? currentBread?.extraPrice ?? 0 : 0;
    const draft: CartItemDraft = {
      draftId: `${item.id}-${currentBread?.id ?? 'nb'}-${Date.now()}`,
      menuItemId: item.id,
      isCustom: false,
      name: item.name,
      category: item.category,
      breadId: item.supportsBread ? currentBread?.id : undefined,
      breadName: item.supportsBread ? currentBread?.name : undefined,
      breadVariant: item.supportsBread ? currentBread?.variants?.[0] : undefined,
      basePrice: item.price + breadExtra,
      toppings: [],
      quantity: 1,
    };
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

  const total = cart.reduce((sum, item) => {
    const tSum = item.toppings.reduce((s, t) => s + t.price, 0);
    return sum + (item.basePrice + tSum) * item.quantity;
  }, 0);

  const handleConfirmBarraOrder = async () => {
    if (cart.length === 0) return;
    setOrderError(null);
    setSubmitting(true);
    try {
      await onCreateBarraOrder({
        customerName: customerLabel.trim(),
        transferReference: transferRef.trim() || undefined,
        items: cart,
      });
    } catch (err) {
      setOrderError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const visibleItems =
    activeCategory === 'custom'
      ? []
      : menuItems.filter((m) => m.category === activeCategory && m.available);

  return (
    <div className="max-w-7xl mx-auto px-4 py-5 space-y-4">
      {/* Compact Tablet Top Strip */}
      <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Sandwich className="w-5 h-5 text-[#BA1F16]" />
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0D4D2C]">
              Pedí en Barra · Pantalla Rápida
            </h2>
            <p className="text-xs text-[#575247]">
              Elegí tu pan y tocá los productos. No hace falta ingresar teléfono ni mail.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono-tabular font-bold text-[#0D4D2C]">
            Sesión: {authUser.username}
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg border border-[#0D4D2C]/30 text-xs font-bold flex items-center gap-1.5 hover:bg-[#F6F0DF]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Barra</span>
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Touch Menu */}
        <div className="lg:col-span-8 space-y-4">
          {/* Bread Picker */}
          <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-3.5 flex flex-wrap items-center gap-2.5">
            <span className="font-display font-extrabold text-xs uppercase text-[#0D4D2C] mr-1">
              1. Tu Pan:
            </span>
            {availableBreads.map((b) => {
              const active = currentBread?.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBreadId(b.id)}
                  className={`px-4 py-2.5 rounded-lg font-display font-extrabold text-sm border-2 transition-colors min-h-[44px] ${
                    active
                      ? 'bg-[#BA1F16] text-[#FBF7EC] border-[#BA1F16]'
                      : 'bg-[#F6F0DF] text-[#1C1B18] border-[#0D4D2C]/25'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {KIOSK_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`px-4 py-2.5 rounded-lg font-display font-bold text-sm border transition-colors min-h-[44px] ${
                  activeCategory === cat.key
                    ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                    : 'bg-[#FBF7EC] text-[#1C1B18] border-[#0D4D2C]/25 hover:border-[#0D4D2C]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Grid or Custom Builder */}
          {activeCategory === 'custom' ? (
            <CustomSandwichBuilder
              breads={breads}
              toppings={toppings}
              settings={settings}
              defaultBreadId={selectedBreadId}
              compact
              onAddToCart={(draft) => setCart((prev) => [...prev, draft])}
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3.5">
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border-2 border-[#0D4D2C]/25 bg-[#FBF7EC] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-[#BA1F16]">
                        {item.name}
                      </h3>
                      <span className="font-mono-tabular text-base font-bold text-[#0D4D2C]">
                        {formatARS(item.price)}
                      </span>
                    </div>
                    <p className="text-xs text-[#575247] mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => addQuickItem(item)}
                      className="flex-1 py-2.5 px-3 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] font-bold text-sm hover:bg-[#09371f] min-h-[44px]"
                    >
                      + Agregar
                    </button>
                    {item.supportsExtras && (
                      <button
                        type="button"
                        onClick={() => setExtrasModalItem(item)}
                        className="py-2.5 px-3 rounded-lg border border-[#0D4D2C]/30 bg-[#F6F0DF] text-xs font-bold hover:border-[#0D4D2C] min-h-[44px]"
                      >
                        Extras
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Always-visible Counter Cart */}
        <div className="lg:col-span-4 rounded-2xl border-2 border-[#0D4D2C] bg-[#FBF7EC] p-4 space-y-4 lg:sticky lg:top-4">
          <div className="flex items-center justify-between border-b border-[#0D4D2C]/20 pb-3">
            <h3 className="font-display text-lg font-extrabold text-[#0D4D2C] uppercase">
              Tu Pedido en Barra
            </h3>
            <span className="font-mono-tabular text-xs font-bold text-[#575247]">
              {cart.reduce((s, i) => s + i.quantity, 0)} ítems
            </span>
          </div>

          {cart.length === 0 ? (
            <p className="text-sm text-[#575247] py-6 text-center">
              Tocá cualquier sándwich o bebida para sumarlo acá.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
              {cart.map((item) => {
                const tSum = item.toppings.reduce((s, t) => s + t.price, 0);
                return (
                  <div
                    key={item.draftId}
                    className="p-3 rounded-xl bg-[#F6F0DF] border border-[#0D4D2C]/15 space-y-1.5"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-sm text-[#BA1F16]">{item.name}</div>
                        {item.breadName && (
                          <div className="text-[11px] text-[#575247]">{item.breadName}</div>
                        )}
                        {item.toppings.length > 0 && (
                          <div className="text-[11px] text-[#1C1B18]">
                            + {item.toppings.map((t) => t.name).join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((x) => x.draftId !== item.draftId))
                        }
                        className="text-[#575247] hover:text-[#BA1F16] p-1"
                        aria-label="Quitar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.draftId, -1)}
                          className="w-8 h-8 rounded bg-[#FBF7EC] border border-[#0D4D2C]/25 flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono-tabular text-sm font-bold w-6 text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.draftId, 1)}
                          className="w-8 h-8 rounded bg-[#FBF7EC] border border-[#0D4D2C]/25 flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-mono-tabular text-sm font-bold">
                        {formatARS((item.basePrice + tSum) * item.quantity)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2.5 border-t border-[#0D4D2C]/20 pt-3">
            <input
              type="text"
              value={customerLabel}
              onChange={(e) => setCustomerLabel(e.target.value)}
              placeholder="Nombre corto o Nº de mesa (opcional)"
              maxLength={35}
              className="w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
            />
            <input
              type="text"
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              placeholder="Titular de transferencia (opcional)"
              maxLength={45}
              className="w-full px-3 py-2.5 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
            />

            <div className="flex items-baseline justify-between pt-1">
              <span className="font-display font-bold text-base text-[#0D4D2C]">TOTAL</span>
              <span className="font-mono-tabular text-2xl font-extrabold text-[#BA1F16]">
                {formatARS(total)}
              </span>
            </div>

            {orderError && (
              <p className="text-xs font-semibold text-[#BA1F16]">{orderError}</p>
            )}

            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={handleConfirmBarraOrder}
              className="w-full py-3.5 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-display font-extrabold text-base hover:bg-[#93160F] disabled:opacity-45 min-h-[50px]"
            >
              {submitting ? 'Registrando...' : 'Confirmar Pedido en Barra'}
            </button>
          </div>
        </div>
      </div>

      {extrasModalItem && (
        <SandwichExtrasModal
          item={extrasModalItem}
          breads={breads}
          toppings={toppings}
          initialBreadId={selectedBreadId}
          onClose={() => setExtrasModalItem(null)}
          onAddToCart={(draft) => setCart((prev) => [...prev, draft])}
        />
      )}
    </div>
  );
}

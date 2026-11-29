import React, { useState } from 'react';
import {
  Check,
  Copy,
  History,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  CartItemDraft,
  DeliveryMode,
  Order,
  StoreSettings,
} from '../types.ts';
import {
  buildWhatsAppOrderUrl,
  formatARS,
  formatDateTimeAR,
} from '../utils/format.ts';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItemDraft[];
  settings: StoreSettings;
  authUser: AuthUser | null;
  customerHistory: Order[];
  onUpdateQty: (draftId: string, delta: number) => void;
  onRemoveItem: (draftId: string) => void;
  onReorderPastOrder: (order: Order) => void;
  onLoginCustomer: (identifier: string, password: string) => Promise<void>;
  onRegisterCustomer: (input: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<AuthUser>;
  onLogout: () => void;
  onSubmitOrder: (payload: {
    deliveryMode: DeliveryMode;
    customer: {
      name: string;
      phone: string;
      email: string;
      address?: string;
      transferReference?: string;
    };
    notes?: string;
  }) => Promise<Order>;
  onOrderCreated: (order: Order) => void;
}

export function CartCheckoutDrawer({
  isOpen,
  onClose,
  cart,
  settings,
  authUser,
  customerHistory,
  onUpdateQty,
  onRemoveItem,
  onReorderPastOrder,
  onLoginCustomer,
  onRegisterCustomer,
  onLogout,
  onSubmitOrder,
  onOrderCreated,
}: CartCheckoutDrawerProps) {
  const isCustomer = authUser?.role === 'customer';
  const [drawerTab, setDrawerTab] = useState<'cart' | 'history'>('cart');

  // Checkout fields
  const [name, setName] = useState(isCustomer ? authUser.name : '');
  const [phone, setPhone] = useState(isCustomer ? authUser.phone ?? '' : '');
  const [email, setEmail] = useState(isCustomer ? authUser.email ?? '' : '');
  const [deliveryMode, setDeliveryMode] = useState<'retiro' | 'envio'>('retiro');
  const [address, setAddress] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [notes, setNotes] = useState('');

  // Optional registration at checkout
  const [wantRegister, setWantRegister] = useState(false);
  const [registerPassword, setRegisterPassword] = useState('');

  // Inline customer login panel
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [copiedAlias, setCopiedAlias] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (authUser?.role === 'customer') {
      setName(authUser.name);
      setPhone(authUser.phone ?? '');
      setEmail(authUser.email ?? '');
    }
  }, [authUser]);

  if (!isOpen) return null;

  const effectiveName = isCustomer && !name ? authUser.name : name;
  const effectivePhone = isCustomer && !phone ? authUser.phone ?? '' : phone;
  const effectiveEmail = isCustomer && !email ? authUser.email ?? '' : email;

  const subtotal = cart.reduce((sum, item) => {
    const tTotal = item.toppings.reduce((s, t) => s + t.price, 0);
    return sum + (item.basePrice + tTotal) * item.quantity;
  }, 0);
  const deliveryFee =
    deliveryMode === 'envio' && cart.length > 0 ? settings.deliveryFee : 0;
  const total = subtotal + deliveryFee;

  const handleCopyAlias = async () => {
    try {
      await navigator.clipboard.writeText(settings.bankAlias);
      setCopiedAlias(true);
      setTimeout(() => setCopiedAlias(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCustomerSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      await onLoginCustomer(loginId, loginPassword);
      setShowLoginForm(false);
      setLoginPassword('');
    } catch (err) {
      setLoginError((err as Error).message);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (cart.length === 0) return;

    setSubmitting(true);
    try {
      if (!isCustomer && wantRegister) {
        await onRegisterCustomer({
          name: effectiveName,
          phone: effectivePhone,
          email: effectiveEmail,
          password: registerPassword,
        });
      }

      const created = await onSubmitOrder({
        deliveryMode,
        customer: {
          name: effectiveName,
          phone: effectivePhone,
          email: effectiveEmail,
          address: deliveryMode === 'envio' ? address : undefined,
          transferReference: transferReference.trim() || undefined,
        },
        notes: notes.trim() || undefined,
      });

      onOrderCreated(created);
      setTransferReference('');
      setNotes('');
      setRegisterPassword('');
      setWantRegister(false);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg bg-[#FBF7EC] border-l-2 border-[#0D4D2C] h-full flex flex-col">
        {/* Drawer Header */}
        <div className="bg-[#0D4D2C] text-[#FBF7EC] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold uppercase">Tu Pedido</h2>
            <p className="text-xs text-[#F6F0DF]/85">
              Pedido remoto / WhatsApp · Pago por transferencia
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10"
            aria-label="Cerrar carrito"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Strip */}
        <div className="px-5 py-3 bg-[#F6F0DF] border-b border-[#0D4D2C]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          {isCustomer ? (
            <>
              <div className="flex items-center gap-2 font-semibold text-[#0D4D2C]">
                <UserCheck className="w-4 h-4" />
                <span>Hola, {authUser.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setDrawerTab((t) => (t === 'history' ? 'cart' : 'history'))
                  }
                  className="font-bold text-[#BA1F16] hover:underline flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>
                    {drawerTab === 'history' ? 'Volver al Pedido' : 'Mis Pedidos Frecuentes'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="text-[#575247] hover:text-[#1C1B18] underline"
                >
                  Salir
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-[#575247]">
                Podés pedir como invitado o ingresar para ver tu historial frecuente.
              </span>
              <button
                type="button"
                onClick={() => setShowLoginForm((s) => !s)}
                className="font-bold text-[#0D4D2C] hover:underline whitespace-nowrap"
              >
                {showLoginForm ? 'Ocultar ingreso' : 'Ya tengo cuenta'}
              </button>
            </>
          )}
        </div>

        {showLoginForm && !isCustomer && (
          <form
            onSubmit={handleCustomerSignIn}
            className="px-5 py-3 bg-[#F6F0DF] border-b border-[#0D4D2C]/20 space-y-2.5"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Email o Teléfono"
                className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Contraseña"
                className="px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
              />
            </div>
            {loginError && <p className="text-xs text-[#BA1F16] font-semibold">{loginError}</p>}
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold"
            >
              Ingresar y cargar mis datos
            </button>
          </form>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {drawerTab === 'history' && isCustomer ? (
            <div className="space-y-3">
              <h3 className="font-display font-bold text-base text-[#0D4D2C] uppercase">
                Historial de Pedidos Frecuentes
              </h3>
              {customerHistory.length === 0 ? (
                <p className="text-sm text-[#575247]">
                  Todavía no realizaste pedidos con esta cuenta.
                </p>
              ) : (
                customerHistory.map((past) => (
                  <div
                    key={past.id}
                    className="p-4 rounded-xl border border-[#0D4D2C]/25 bg-[#F6F0DF] space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-bold text-[#BA1F16]">
                        {past.code}
                      </span>
                      <span className="text-[#575247]">{formatDateTimeAR(past.createdAt)}</span>
                    </div>
                    <ul className="text-xs space-y-1 text-[#1C1B18]">
                      {past.items.map((it) => (
                        <li key={it.id}>
                          • {it.quantity}x {it.name}
                          {it.breadName ? ` (${it.breadName})` : ''}
                          {it.toppings.length > 0
                            ? ` + ${it.toppings.map((t) => t.name).join(', ')}`
                            : ''}
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between pt-2 border-t border-[#0D4D2C]/15">
                      <span className="font-mono-tabular font-bold text-sm">
                        {formatARS(past.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onReorderPastOrder(past);
                          setDrawerTab('cart');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Volver a pedir</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : cart.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="font-display text-lg font-bold text-[#0D4D2C]">
                Tu pedido está vacío
              </p>
              <p className="text-sm text-[#575247]">
                Elegí un sándwich del menú o armá el tuyo personalizado con tus toppings favoritos.
              </p>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className="space-y-3">
                {cart.map((item) => {
                  const tSum = item.toppings.reduce((s, t) => s + t.price, 0);
                  const lineTotal = (item.basePrice + tSum) * item.quantity;
                  return (
                    <div
                      key={item.draftId}
                      className="p-3.5 rounded-xl border border-[#0D4D2C]/20 bg-[#F6F0DF] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display font-bold text-sm text-[#BA1F16]">
                            {item.name}
                          </div>
                          {item.breadName && (
                            <div className="text-xs text-[#575247]">
                              Pan: {item.breadName}
                              {item.breadVariant ? ` · ${item.breadVariant}` : ''}
                            </div>
                          )}
                          {item.toppings.length > 0 && (
                            <div className="text-xs text-[#1C1B18] mt-1">
                              {item.isCustom ? 'Ingredientes: ' : 'Extras: '}
                              {item.toppings.map((t) => t.name).join(', ')}
                            </div>
                          )}
                          {item.notes && (
                            <div className="text-xs text-[#575247] italic mt-0.5">
                              Nota: {item.notes}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.draftId)}
                          className="p-1.5 text-[#575247] hover:text-[#BA1F16]"
                          aria-label="Eliminar producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.draftId, -1)}
                            className="w-8 h-8 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] flex items-center justify-center"
                            aria-label="Restar"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono-tabular text-sm font-bold w-6 text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.draftId, 1)}
                            className="w-8 h-8 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] flex items-center justify-center"
                            aria-label="Sumar"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono-tabular font-bold text-sm text-[#0D4D2C]">
                          {formatARS(lineTotal)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Customer Details & Transfer Form */}
              <form id="remote-checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
                <div className="border-t border-[#0D4D2C]/20 pt-4 space-y-3">
                  <h3 className="font-display font-bold text-sm uppercase text-[#0D4D2C]">
                    Tus Datos de Contacto
                  </h3>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#575247]">Nombre completo *</span>
                    <input
                      type="text"
                      required
                      value={effectiveName}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej: Sofía Martínez"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#575247]">
                        WhatsApp / Teléfono *
                      </span>
                      <input
                        type="tel"
                        required
                        value={effectivePhone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Ej: 11 5555 1234"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#575247]">Email *</span>
                      <input
                        type="email"
                        required
                        value={effectiveEmail}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="sofia@mail.com"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                      />
                    </label>
                  </div>

                  {!isCustomer && (
                    <div className="rounded-lg border border-[#0D4D2C]/20 bg-[#F6F0DF] p-3 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#0D4D2C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={wantRegister}
                          onChange={(e) => setWantRegister(e.target.checked)}
                          className="accent-[#0D4D2C]"
                        />
                        <span>
                          Quiero crear una cuenta opcional para guardar mi historial de pedidos frecuentes
                        </span>
                      </label>
                      {wantRegister && (
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={registerPassword}
                          onChange={(e) => setRegisterPassword(e.target.value)}
                          placeholder="Elegí una contraseña (mín. 4 caracteres)"
                          className="w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Delivery Mode */}
                <div className="space-y-2.5">
                  <span className="text-xs font-semibold text-[#575247] block">
                    Modalidad de entrega
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMode('retiro')}
                      className={`py-2.5 px-3 rounded-lg border text-xs font-bold ${
                        deliveryMode === 'retiro'
                          ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                          : 'bg-white border-[#0D4D2C]/25 text-[#1C1B18]'
                      }`}
                    >
                      Retiro en el local (Sin cargo)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMode('envio')}
                      className={`py-2.5 px-3 rounded-lg border text-xs font-bold ${
                        deliveryMode === 'envio'
                          ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                          : 'bg-white border-[#0D4D2C]/25 text-[#1C1B18]'
                      }`}
                    >
                      Envío (+{formatARS(settings.deliveryFee)})
                    </button>
                  </div>
                  {deliveryMode === 'envio' && (
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Dirección completa, piso/depto y referencias"
                      className="w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                    />
                  )}
                </div>

                {/* Bank Transfer Info */}
                <div className="rounded-xl border-2 border-[#0D4D2C] bg-[#F6F0DF] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display font-bold text-sm text-[#0D4D2C] uppercase">
                      Pago por Transferencia Bancaria
                    </h4>
                    <span className="font-mono-tabular font-extrabold text-base text-[#BA1F16]">
                      {formatARS(total)}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-[#1C1B18]">
                    <div>
                      Banco: <strong>{settings.bankName}</strong>
                    </div>
                    <div>
                      Titular: <strong>{settings.bankHolder}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span>
                        Alias: <strong className="font-mono-tabular">{settings.bankAlias}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAlias}
                        className="px-2.5 py-1 rounded bg-[#0D4D2C] text-[#FBF7EC] text-[11px] font-bold flex items-center gap-1"
                      >
                        {copiedAlias ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar Alias</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div>
                      CBU/CVU: <span className="font-mono-tabular">{settings.bankCbu}</span>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={transferReference}
                    onChange={(e) => setTransferReference(e.target.value)}
                    placeholder="Titular de quien transfiere o Nº comprobante (opcional)"
                    className="w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-xs"
                  />
                  <p className="text-[11px] text-[#575247]">
                    Una vez verificada la acreditación en nuestra cuenta, tu pedido pasa automáticamente a cocina y se imprime en comandera.
                  </p>
                </div>

                <label className="block">
                  <span className="text-xs font-semibold text-[#575247]">
                    Observaciones generales (opcional)
                  </span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej: Timbre no funciona, cubiertos..."
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
                  />
                </label>

                {errorMsg && (
                  <div className="rounded-lg border border-[#BA1F16] bg-[#BA1F16]/10 px-3 py-2 text-xs font-semibold text-[#BA1F16]">
                    {errorMsg}
                  </div>
                )}
              </form>
            </>
          )}
        </div>

        {/* Footer CTA */}
        {drawerTab === 'cart' && cart.length > 0 && (
          <div className="border-t border-[#0D4D2C]/20 bg-[#F6F0DF] px-5 py-4 space-y-3">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-[#575247]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">{formatARS(subtotal)}</span>
              </div>
              {deliveryFee > 0 && (
                <div className="flex justify-between text-[#575247]">
                  <span>Envío</span>
                  <span className="font-mono-tabular">{formatARS(deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between font-display text-lg font-extrabold text-[#0D4D2C]">
                <span>TOTAL A TRANSFERIR</span>
                <span className="font-mono-tabular text-[#BA1F16]">{formatARS(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="remote-checkout-form"
              disabled={submitting}
              className="w-full py-3.5 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-bold text-sm hover:bg-[#93160F] disabled:opacity-50 transition-colors min-h-[48px]"
            >
              {submitting ? 'Enviando pedido...' : 'Confirmar Pedido'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function OrderTrackingModal({
  order,
  settings,
  onClose,
}: {
  order: Order;
  settings: StoreSettings;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const statusLabels: Record<Order['status'], { title: string; desc: string }> = {
    pending_payment: {
      title: 'Esperando verificación de transferencia',
      desc: 'Transferí el total al alias indicado. En cuanto confirmemos el ingreso del pago, la comandera imprimirá tu pedido para cocina.',
    },
    preparing: {
      title: 'Pago confirmado · En preparación',
      desc: 'Ya recibimos tu transferencia y estamos preparando tu pedido en El Refugio.',
    },
    ready: {
      title: '¡Tu pedido está listo!',
      desc:
        order.deliveryMode === 'envio'
          ? 'Tu pedido salió o está listo para despacho.'
          : 'Podés pasar a retirarlo por el mostrador.',
    },
    delivered: {
      title: 'Pedido entregado',
      desc: '¡Gracias por elegir El Refugio!',
    },
    cancelled: {
      title: 'Pedido cancelado',
      desc: 'No se pudo confirmar el pago o el pedido fue cancelado.',
    },
  };

  const info = statusLabels[order.status];
  const waUrl = buildWhatsAppOrderUrl(order, settings);

  const copyAlias = async () => {
    try {
      await navigator.clipboard.writeText(settings.bankAlias);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-[#FBF7EC] border-2 border-[#0D4D2C] rounded-2xl max-w-lg w-full overflow-hidden">
        <div className="bg-[#0D4D2C] text-[#FBF7EC] px-5 py-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#F6F0DF]/80">Seguimiento en vivo</span>
            <h3 className="font-display text-2xl font-extrabold font-mono-tabular">
              Pedido {order.code}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10"
            aria-label="Cerrar seguimiento"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div
            className={`p-4 rounded-xl border-2 ${
              order.paymentStatus === 'confirmed'
                ? 'border-[#0D4D2C] bg-[#0D4D2C]/10'
                : order.paymentStatus === 'rejected'
                ? 'border-[#BA1F16] bg-[#BA1F16]/10'
                : 'border-[#BA1F16]/50 bg-[#F6F0DF]'
            }`}
          >
            <div className="font-display font-extrabold text-base text-[#0D4D2C]">
              {info.title}
            </div>
            <p className="text-xs text-[#1C1B18] mt-1 leading-relaxed">{info.desc}</p>
          </div>

          {order.paymentStatus === 'pending' && (
            <div className="p-4 rounded-xl border border-[#0D4D2C]/25 bg-[#F6F0DF] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0D4D2C]">Datos para transferir</span>
                <span className="font-mono-tabular font-extrabold text-sm text-[#BA1F16]">
                  {formatARS(order.total)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>
                  Alias: <strong className="font-mono-tabular">{settings.bankAlias}</strong>
                </span>
                <button
                  type="button"
                  onClick={copyAlias}
                  className="px-2.5 py-1 rounded bg-[#0D4D2C] text-[#FBF7EC] font-bold"
                >
                  {copied ? 'Copiado' : 'Copiar Alias'}
                </button>
              </div>
              <div>
                CBU: <span className="font-mono-tabular">{settings.bankCbu}</span>
              </div>
            </div>
          )}

          <div className="border-t border-[#0D4D2C]/20 pt-3 space-y-1.5 text-sm">
            {order.items.map((it) => (
              <div key={it.id} className="flex justify-between gap-2">
                <div>
                  <span className="font-semibold">
                    {it.quantity}x {it.name}
                  </span>
                  {it.breadName && (
                    <span className="text-xs text-[#575247]"> ({it.breadName})</span>
                  )}
                  {it.toppings.length > 0 && (
                    <div className="text-xs text-[#575247]">
                      + {it.toppings.map((t) => t.name).join(', ')}
                    </div>
                  )}
                </div>
                <span className="font-mono-tabular font-semibold">
                  {formatARS(it.lineTotal)}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t border-[#0D4D2C]/20 font-bold">
              <span>TOTAL</span>
              <span className="font-mono-tabular text-[#BA1F16]">{formatARS(order.total)}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 px-4 rounded-xl bg-[#0D4D2C] text-[#FBF7EC] font-bold text-xs flex items-center justify-center gap-2 hover:bg-[#09371f]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Enviar resumen y comprobante por WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="py-3 px-4 rounded-xl border border-[#0D4D2C]/30 text-xs font-bold hover:bg-[#F6F0DF]"
            >
              Volver al Menú
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

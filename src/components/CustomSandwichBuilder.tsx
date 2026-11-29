import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus, Sandwich, X } from 'lucide-react';
import type {
  BreadOption,
  CartItemDraft,
  MenuItem,
  StoreSettings,
  ToppingCategory,
  ToppingItem,
} from '../types.ts';
import { formatARS } from '../utils/format.ts';

const TOPPING_GROUPS: Array<{ key: ToppingCategory; label: string }> = [
  { key: 'proteina', label: 'Proteínas' },
  { key: 'queso', label: 'Quesos' },
  { key: 'vegetal', label: 'Vegetales y Toppings' },
  { key: 'salsa', label: 'Salsas y Aderezos' },
];

interface CustomSandwichBuilderProps {
  breads: BreadOption[];
  toppings: ToppingItem[];
  settings: StoreSettings;
  defaultBreadId: string;
  compact?: boolean;
  onAddToCart: (draft: CartItemDraft) => void;
}

export function CustomSandwichBuilder({
  breads,
  toppings,
  settings,
  defaultBreadId,
  compact = false,
  onAddToCart,
}: CustomSandwichBuilderProps) {
  const availableBreads = breads.filter((b) => b.available);
  const [selectedBreadId, setSelectedBreadId] = useState<string>(
    availableBreads.find((b) => b.id === defaultBreadId)?.id ?? availableBreads[0]?.id ?? ''
  );
  const currentBread =
    availableBreads.find((b) => b.id === selectedBreadId) ?? availableBreads[0];

  const [selectedVariant, setSelectedVariant] = useState<string>(
    currentBread?.variants?.[0] ?? 'Clásica'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [customName, setCustomName] = useState('');
  const [notes, setNotes] = useState('');
  const [justAdded, setJustAdded] = useState(false);

  const selectedToppings = useMemo(
    () => toppings.filter((t) => t.available && selectedIds.includes(t.id)),
    [toppings, selectedIds]
  );

  const basePrice = (currentBread?.customBasePrice ?? 4500) + settings.customSandwichBaseFee;
  const toppingsTotal = selectedToppings.reduce((sum, t) => sum + t.price, 0);
  const unitPrice = basePrice + toppingsTotal;
  const totalPrice = unitPrice * quantity;

  const toggleTopping = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectBread = (bread: BreadOption) => {
    setSelectedBreadId(bread.id);
    setSelectedVariant(bread.variants?.[0] ?? 'Clásica');
  };

  const handleAdd = () => {
    if (!currentBread || selectedToppings.length === 0) return;
    onAddToCart({
      draftId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: null,
      isCustom: true,
      name: customName.trim() || 'Sándwich Personalizado',
      category: 'personalizado',
      breadId: currentBread.id,
      breadName: currentBread.name,
      breadVariant: selectedVariant,
      basePrice,
      toppings: selectedToppings.map((t) => ({
        toppingId: t.id,
        name: t.name,
        price: t.price,
      })),
      quantity,
      notes: notes.trim() || undefined,
    });
    setSelectedIds([]);
    setQuantity(1);
    setCustomName('');
    setNotes('');
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <section
      id="armar-sandwich"
      className="rounded-2xl border-2 border-[#0D4D2C] bg-[#FBF7EC] overflow-hidden"
    >
      {/* Banner header */}
      <div className="bg-[#0D4D2C] text-[#FBF7EC] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Sandwich className="w-6 h-6 text-[#F6F0DF]" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight uppercase">
              Armá tu Sándwich Personalizado
            </h2>
            <p className="text-xs sm:text-sm text-[#F6F0DF]/85">
              Elegí tu pan artesanal y sumá todos los ingredientes que quieras con precio dinámico en vivo.
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="block text-xs text-[#F6F0DF]/80">Total estimado</span>
          <span className="font-mono-tabular text-2xl font-bold text-[#FBF7EC]">
            {formatARS(totalPrice)}
          </span>
        </div>
      </div>

      <div className={`p-5 sm:p-6 grid gap-6 ${compact ? 'grid-cols-1' : 'lg:grid-cols-12'}`}>
        {/* Left/Main Builder Controls */}
        <div className={compact ? 'space-y-6' : 'lg:col-span-8 space-y-6'}>
          {/* Step 1: Bread */}
          <div>
            <div className="flex items-baseline justify-between mb-3">
              <h3 className="font-display text-base font-extrabold text-[#0D4D2C] uppercase tracking-wide">
                1. Elegí tu Pan Base
              </h3>
              <span className="text-xs text-[#575247]">Incluye pan artesanal recién horneado</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {availableBreads.map((bread) => {
                const active = currentBread?.id === bread.id;
                return (
                  <button
                    key={bread.id}
                    type="button"
                    onClick={() => handleSelectBread(bread)}
                    className={`text-left p-4 rounded-xl border-2 transition-all min-h-[44px] ${
                      active
                        ? 'border-[#BA1F16] bg-[#F6F0DF]'
                        : 'border-[#0D4D2C]/25 bg-white/60 hover:border-[#0D4D2C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-extrabold text-lg text-[#BA1F16]">
                        {bread.name}
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-[#0D4D2C]">
                        {formatARS(bread.customBasePrice + settings.customSandwichBaseFee)}
                      </span>
                    </div>
                    {bread.subtitle && (
                      <p className="text-xs text-[#575247] mt-1">{bread.subtitle}</p>
                    )}
                    {active && bread.variants && bread.variants.length > 1 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {bread.variants.map((variant) => (
                          <span
                            key={variant}
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVariant(variant);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedVariant(variant);
                              }
                            }}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                              selectedVariant === variant
                                ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                                : 'bg-[#FBF7EC] text-[#1C1B18] border-[#0D4D2C]/30 hover:border-[#0D4D2C]'
                            }`}
                          >
                            {variant}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Toppings by category */}
          <div className="space-y-5">
            <h3 className="font-display text-base font-extrabold text-[#0D4D2C] uppercase tracking-wide">
              2. Elegí tus Ingredientes y Toppings
            </h3>
            {TOPPING_GROUPS.map((group) => {
              const items = toppings.filter(
                (t) => t.category === group.key && t.available
              );
              if (items.length === 0) return null;
              return (
                <div key={group.key}>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#575247] mb-2 border-b border-[#0D4D2C]/15 pb-1">
                    {group.label}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {items.map((topping) => {
                      const isSelected = selectedIds.includes(topping.id);
                      return (
                        <button
                          key={topping.id}
                          type="button"
                          onClick={() => toggleTopping(topping.id)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-all min-h-[44px] ${
                            isSelected
                              ? 'border-[#0D4D2C] bg-[#0D4D2C] text-[#FBF7EC]'
                              : 'border-[#0D4D2C]/20 bg-[#F6F0DF]/70 text-[#1C1B18] hover:border-[#0D4D2C]/60'
                          }`}
                        >
                          <span className="text-sm font-medium leading-tight flex items-center gap-1.5">
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>{topping.name}</span>
                          </span>
                          <span
                            className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                              isSelected ? 'text-[#F6F0DF]' : 'text-[#BA1F16]'
                            }`}
                          >
                            +{formatARS(topping.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Summary & Dynamic Price Card */}
        <div
          className={`${
            compact ? '' : 'lg:col-span-4'
          } rounded-xl border border-[#0D4D2C]/30 bg-[#F6F0DF] p-5 flex flex-col justify-between gap-4`}
        >
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#BA1F16] uppercase">
                Tu Creación
              </h3>
              <p className="text-xs text-[#575247]">
                {currentBread?.name} · {selectedVariant}
              </p>
            </div>

            <div className="space-y-1.5 text-sm border-t border-b border-[#0D4D2C]/20 py-3">
              <div className="flex justify-between">
                <span className="font-medium">Pan base ({currentBread?.name})</span>
                <span className="font-mono-tabular font-semibold">{formatARS(basePrice)}</span>
              </div>
              {selectedToppings.length === 0 ? (
                <p className="text-xs text-[#575247] italic pt-1">
                  Seleccioná al menos un ingrediente de la lista para armar tu sándwich.
                </p>
              ) : (
                selectedToppings.map((t) => (
                  <div key={t.id} className="flex justify-between items-center text-xs">
                    <span className="text-[#1C1B18]">+ {t.name}</span>
                    <span className="font-mono-tabular text-[#575247]">
                      {formatARS(t.price)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2.5">
              <label className="block">
                <span className="text-xs font-semibold text-[#575247]">
                  Nombre para tu sándwich (opcional)
                </span>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ej: El Especial de Pablo"
                  maxLength={45}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] text-sm focus:outline-none focus:border-[#0D4D2C]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#575247]">
                  Aclaración para cocina (opcional)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej: Bien tostado, sin sal"
                  maxLength={90}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] text-sm focus:outline-none focus:border-[#0D4D2C]"
                />
              </label>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1C1B18]">Cantidad</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] flex items-center justify-center hover:bg-white"
                  aria-label="Restar cantidad"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono-tabular w-7 text-center font-bold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="w-9 h-9 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] flex items-center justify-center hover:bg-white"
                  aria-label="Sumar cantidad"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <span className="font-display font-bold text-base text-[#0D4D2C]">TOTAL</span>
              <span className="font-mono-tabular text-2xl font-extrabold text-[#BA1F16]">
                {formatARS(totalPrice)}
              </span>
            </div>

            <button
              type="button"
              disabled={selectedToppings.length === 0}
              onClick={handleAdd}
              className="w-full py-3 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-bold text-sm tracking-wide hover:bg-[#93160F] disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[46px]"
            >
              {justAdded ? 'Agregado al pedido' : 'Agregar Sándwich al Pedido'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

interface SandwichExtrasModalProps {
  item: MenuItem;
  breads: BreadOption[];
  toppings: ToppingItem[];
  initialBreadId: string;
  onClose: () => void;
  onAddToCart: (draft: CartItemDraft) => void;
}

export function SandwichExtrasModal({
  item,
  breads,
  toppings,
  initialBreadId,
  onClose,
  onAddToCart,
}: SandwichExtrasModalProps) {
  const availableBreads = breads.filter((b) => b.available);
  const [breadId, setBreadId] = useState(
    availableBreads.find((b) => b.id === initialBreadId)?.id ?? availableBreads[0]?.id ?? ''
  );
  const currentBread = availableBreads.find((b) => b.id === breadId) ?? availableBreads[0];
  const [breadVariant, setBreadVariant] = useState(
    currentBread?.variants?.[0] ?? 'Clásica'
  );
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  const selectedExtras = toppings.filter((t) => t.available && extraIds.includes(t.id));
  const breadExtra = item.supportsBread ? currentBread?.extraPrice ?? 0 : 0;
  const extrasTotal = selectedExtras.reduce((s, t) => s + t.price, 0);
  const unitPrice = item.price + breadExtra + extrasTotal;

  const toggleExtra = (id: string) => {
    setExtraIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    onAddToCart({
      draftId: `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      menuItemId: item.id,
      isCustom: false,
      name: item.name,
      category: item.category,
      breadId: item.supportsBread ? currentBread?.id : undefined,
      breadName: item.supportsBread ? currentBread?.name : undefined,
      breadVariant: item.supportsBread ? breadVariant : undefined,
      basePrice: item.price + breadExtra,
      toppings: selectedExtras.map((t) => ({
        toppingId: t.id,
        name: t.name,
        price: t.price,
      })),
      quantity,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#FBF7EC] border-2 border-[#0D4D2C] rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-[#0D4D2C] text-[#FBF7EC] px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-extrabold uppercase">{item.name}</h3>
            <p className="text-xs text-[#F6F0DF]/85">{item.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-[#FBF7EC]"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {item.supportsBread && (
            <div>
              <h4 className="font-display text-sm font-extrabold text-[#0D4D2C] uppercase mb-2">
                Pan
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                {availableBreads.map((b) => {
                  const active = currentBread?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setBreadId(b.id);
                        setBreadVariant(b.variants?.[0] ?? 'Clásica');
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition-colors ${
                        active
                          ? 'border-[#BA1F16] bg-[#F6F0DF]'
                          : 'border-[#0D4D2C]/25 bg-white/60'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-display font-bold text-[#BA1F16]">{b.name}</span>
                        {b.extraPrice > 0 && (
                          <span className="font-mono-tabular text-xs font-semibold">
                            +{formatARS(b.extraPrice)}
                          </span>
                        )}
                      </div>
                      {active && b.variants && b.variants.length > 1 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {b.variants.map((v) => (
                            <span
                              key={v}
                              onClick={(e) => {
                                e.stopPropagation();
                                setBreadVariant(v);
                              }}
                              className={`px-2 py-0.5 text-xs rounded border cursor-pointer ${
                                breadVariant === v
                                  ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                                  : 'bg-[#FBF7EC] border-[#0D4D2C]/30'
                              }`}
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {item.supportsExtras && (
            <div>
              <h4 className="font-display text-sm font-extrabold text-[#0D4D2C] uppercase mb-2">
                Agregar Ingredientes Extra
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {toppings
                  .filter((t) => t.available)
                  .map((t) => {
                    const active = extraIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleExtra(t.id)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left text-sm min-h-[42px] ${
                          active
                            ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                            : 'bg-[#F6F0DF] text-[#1C1B18] border-[#0D4D2C]/20'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{t.name}</span>
                        </span>
                        <span
                          className={`font-mono-tabular text-xs font-semibold ${
                            active ? 'text-[#F6F0DF]' : 'text-[#BA1F16]'
                          }`}
                        >
                          +{formatARS(t.price)}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-semibold text-[#575247]">
              Notas o cambios (opcional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Sin cebolla, poco alioli..."
              maxLength={90}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0D4D2C]/30 bg-white text-sm"
            />
          </label>
        </div>

        <div className="border-t border-[#0D4D2C]/20 bg-[#F6F0DF] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-10 h-10 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] flex items-center justify-center"
              aria-label="Restar"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-mono-tabular w-7 text-center font-bold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="w-10 h-10 rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] flex items-center justify-center"
              aria-label="Sumar"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 sm:flex-initial px-6 py-3 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-bold text-sm hover:bg-[#93160F] transition-colors min-h-[44px]"
          >
            Agregar · {formatARS(unitPrice * quantity)}
          </button>
        </div>
      </div>
    </div>
  );
}

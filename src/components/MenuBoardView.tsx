import React, { useState } from 'react';
import { Flame, Image as ImageIcon, Plus, SlidersHorizontal, Snowflake, X } from 'lucide-react';
import type {
  BreadOption,
  CartItemDraft,
  MenuItem,
  StoreSettings,
  ToppingItem,
} from '../types.ts';
import { formatARS } from '../utils/format.ts';
import { CustomSandwichBuilder, SandwichExtrasModal } from './CustomSandwichBuilder.tsx';
import {
  BebidaCanArt,
  CheckerboardGrid,
  ClassicSandwichArt,
  MascotSandwichSVG,
  MilanesaNapoArt,
  MiniPeakSVG,
  MountainPeaksSVG,
  PapasArt,
  PizzaSliceArt,
} from './RefugioArt.tsx';

interface MenuBoardViewProps {
  breads: BreadOption[];
  menuItems: MenuItem[];
  toppings: ToppingItem[];
  settings: StoreSettings;
  onAddToCart: (draft: CartItemDraft) => void;
}

export function MenuBoardView({
  breads,
  menuItems,
  toppings,
  settings,
  onAddToCart,
}: MenuBoardViewProps) {
  const availableBreads = breads.filter((b) => b.available);
  const [selectedBreadId, setSelectedBreadId] = useState(
    availableBreads[0]?.id ?? 'bread-focaccia'
  );
  const currentBread =
    availableBreads.find((b) => b.id === selectedBreadId) ?? availableBreads[0];
  const [selectedFocacciaVariant, setSelectedFocacciaVariant] = useState(
    availableBreads[0]?.variants?.[0] ?? 'Clásica'
  );
  const [extrasModalItem, setExtrasModalItem] = useState<MenuItem | null>(null);
  const [showOriginalPoster, setShowOriginalPoster] = useState(false);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  const quickAddItem = (item: MenuItem) => {
    const breadExtra = item.supportsBread ? currentBread?.extraPrice ?? 0 : 0;
    onAddToCart({
      draftId: `${item.id}-${currentBread?.id ?? 'nb'}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 5)}`,
      menuItemId: item.id,
      isCustom: false,
      name: item.name,
      category: item.category,
      breadId: item.supportsBread ? currentBread?.id : undefined,
      breadName: item.supportsBread ? currentBread?.name : undefined,
      breadVariant: item.supportsBread
        ? currentBread?.id === 'bread-focaccia'
          ? selectedFocacciaVariant
          : currentBread?.variants?.[0]
        : undefined,
      basePrice: item.price + breadExtra,
      toppings: [],
      quantity: 1,
    });
    setAddedFeedbackId(item.id);
    setTimeout(() => setAddedFeedbackId(null), 1200);
  };

  const coldSandwiches = menuItems.filter(
    (m) => m.category === 'sandwiches_frios' && m.available
  );
  const hotSandwiches = menuItems.filter(
    (m) => m.category === 'sandwiches_calientes' && m.available
  );
  const clasicos = menuItems.filter((m) => m.category === 'clasicos' && m.available);
  const alPlato = menuItems.filter((m) => m.category === 'al_plato' && m.available);
  const pizzetas = menuItems.filter((m) => m.category === 'pizzetas' && m.available);
  const papas = menuItems.filter((m) => m.category === 'papas' && m.available);
  const bebidas = menuItems.filter((m) => m.category === 'bebidas' && m.available);

  const renderSandwichRow = (item: MenuItem) => {
    const justAdded = addedFeedbackId === item.id;
    return (
      <div
        key={item.id}
        className="py-3 border-b border-[#0D4D2C]/15 last:border-b-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <MiniPeakSVG className="w-9 h-5 shrink-0 mt-1 hidden sm:block" />
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-2">
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#BA1F16] tracking-tight shrink-0">
                {item.name}
              </h3>
              <span className="menu-leader hidden sm:block" />
              <span className="font-mono-tabular text-base sm:text-lg font-extrabold text-[#0D4D2C] shrink-0">
                {formatARS(item.price)}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#1C1B18]/90 mt-0.5 leading-snug">
              {item.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {item.supportsExtras && (
            <button
              type="button"
              onClick={() => setExtrasModalItem(item)}
              className="px-3 py-2 rounded-lg border border-[#0D4D2C]/35 bg-[#F6F0DF] text-[#0D4D2C] text-xs font-bold hover:border-[#0D4D2C] flex items-center gap-1 min-h-[40px] whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Extras</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => quickAddItem(item)}
            className="px-4 py-2 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold hover:bg-[#09371f] transition-colors flex items-center gap-1 min-h-[40px] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{justAdded ? 'Agregado' : 'Agregar'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Main Vintage Poster Frame */}
      <div className="rounded-3xl border-[3px] border-[#0D4D2C] bg-[#FBF7EC] p-4 sm:p-7 space-y-7 shadow-sm">
        {/* Poster Brand Header */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#0D4D2C]/15 pb-5">
          <div className="hidden sm:block">
            <CheckerboardGrid rows={3} cols={4} />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mx-auto text-center sm:text-left">
            <MascotSandwichSVG className="w-24 h-20 sm:w-28 sm:h-24 shrink-0" />
            <div>
              <h1
                className="font-display text-4xl sm:text-5xl font-extrabold text-[#BA1F16] tracking-tight leading-none uppercase"
                style={{ textWrap: 'balance' }}
              >
                El Refugio
              </h1>
              <p className="font-display italic font-bold text-base sm:text-lg text-[#BA1F16] mt-1">
                de sandwich y focaccias
              </p>
              <p className="text-xs text-[#575247] mt-1">
                Elegí tu sándwich o armalo a tu gusto · Confirmamos transferencia al instante
              </p>
            </div>
          </div>

          <div className="hidden sm:block">
            <CheckerboardGrid rows={3} cols={4} />
          </div>
        </header>

        {/* STEP 1: ELEGÍ TU PAN */}
        <section id="menu-carta" className="space-y-3">
          <div className="flex justify-center">
            <div className="inline-flex items-center justify-center px-6 py-1.5 rounded-full bg-[#0D4D2C] text-[#FBF7EC] font-display text-sm sm:text-base font-extrabold tracking-wide uppercase">
              1. Elegí tu Pan
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#0D4D2C] bg-[#F6F0DF]/70 p-4 grid sm:grid-cols-2 gap-4 items-center">
            {availableBreads.map((bread) => {
              const active = currentBread?.id === bread.id;
              return (
                <div
                  key={bread.id}
                  onClick={() => setSelectedBreadId(bread.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBreadId(bread.id);
                    }
                  }}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all text-center ${
                    active
                      ? 'border-[#BA1F16] bg-[#FBF7EC]'
                      : 'border-transparent hover:border-[#0D4D2C]/35'
                  }`}
                >
                  <div className="font-display text-2xl font-extrabold text-[#BA1F16] tracking-tight">
                    {bread.name}
                  </div>
                  {bread.subtitle && (
                    <div className="text-xs font-semibold text-[#1C1B18] mt-0.5">
                      {bread.subtitle}
                    </div>
                  )}
                  {active && bread.variants && bread.variants.length > 1 && (
                    <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                      {bread.variants.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFocacciaVariant(v);
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                            selectedFocacciaVariant === v
                              ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                              : 'bg-[#F6F0DF] text-[#1C1B18] border-[#0D4D2C]/25'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* STEP 2: ELEGÍ TU SÁNDWICH */}
        <section className="space-y-5">
          <div className="flex justify-center">
            <div className="inline-flex items-center justify-center px-6 py-1.5 rounded-full bg-[#0D4D2C] text-[#FBF7EC] font-display text-sm sm:text-base font-extrabold tracking-wide uppercase">
              2. Elegí tu Sándwich
            </div>
          </div>

          {/* SÁNDWICHES FRÍOS */}
          <div className="rounded-2xl border-2 border-[#0D4D2C] p-4 sm:p-5 space-y-2 bg-[#FBF7EC]">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0D4D2C] text-[#FBF7EC]">
                <Snowflake className="w-4 h-4" />
                <h2 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide">
                  Sándwiches Fríos
                </h2>
              </div>
            </div>
            <div>{coldSandwiches.map(renderSandwichRow)}</div>
          </div>

          {/* SÁNDWICHES CALIENTES */}
          <div className="rounded-2xl border-2 border-[#BA1F16] p-4 sm:p-5 space-y-2 bg-[#FBF7EC]">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#BA1F16] text-[#FBF7EC]">
                <Flame className="w-4 h-4" />
                <h2 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide">
                  Sándwiches Calientes
                </h2>
              </div>
            </div>
            <div>{hotSandwiches.map(renderSandwichRow)}</div>
          </div>
        </section>

        {/* CLÁSICOS COMPLETOS & AL PLATO */}
        <section className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl border-2 border-[#0D4D2C] p-4 sm:p-5 space-y-3 bg-[#FBF7EC]">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex px-4 py-1 rounded-full bg-[#0D4D2C] text-[#FBF7EC]">
                <h2 className="font-display text-sm font-extrabold uppercase">
                  Clásicos Completos
                </h2>
              </div>
              <ClassicSandwichArt className="w-14 h-12 shrink-0" />
            </div>
            <div className="divide-y divide-[#0D4D2C]/15">
              {clasicos.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-extrabold text-[#BA1F16]">
                        {item.name}
                      </span>
                      <span className="font-mono-tabular font-bold text-sm text-[#0D4D2C]">
                        {formatARS(item.price)}
                      </span>
                    </div>
                    <p className="text-xs text-[#1C1B18]">{item.description}</p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExtrasModalItem(item)}
                      className="px-2.5 py-2 rounded-lg border border-[#0D4D2C]/30 text-xs font-bold min-h-[40px]"
                    >
                      Extras
                    </button>
                    <button
                      type="button"
                      onClick={() => quickAddItem(item)}
                      className="px-3.5 py-2 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold min-h-[40px]"
                    >
                      {addedFeedbackId === item.id ? 'Agregado' : '+ Agregar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#0D4D2C] p-4 sm:p-5 space-y-3 bg-[#FBF7EC]">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex px-4 py-1 rounded-full bg-[#0D4D2C] text-[#FBF7EC]">
                <h2 className="font-display text-sm font-extrabold uppercase">Al Plato</h2>
              </div>
              <MilanesaNapoArt className="w-16 h-12 shrink-0" />
            </div>
            <div className="divide-y divide-[#0D4D2C]/15">
              {alPlato.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-display text-xl font-extrabold text-[#BA1F16] leading-tight">
                      {item.name}
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-xs font-semibold text-[#1C1B18]">
                        {item.description}
                      </span>
                      <span className="font-mono-tabular font-bold text-base text-[#0D4D2C]">
                        {formatARS(item.price)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickAddItem(item)}
                    className="px-4 py-2 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold min-h-[40px] shrink-0"
                  >
                    {addedFeedbackId === item.id ? 'Agregado' : '+ Agregar'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PIZZETAS / PAPAS / BEBIDAS */}
        <section className="grid md:grid-cols-3 gap-5">
          {/* PIZZETAS */}
          <div className="rounded-2xl border-2 border-[#0D4D2C] p-4 space-y-3 bg-[#FBF7EC]">
            <div className="flex items-center justify-between">
              <div className="inline-flex px-4 py-1 rounded-full bg-[#0D4D2C] text-[#FBF7EC]">
                <h2 className="font-display text-sm font-extrabold uppercase">Pizzetas</h2>
              </div>
              <PizzaSliceArt className="w-11 h-11" />
            </div>
            <div className="divide-y divide-[#0D4D2C]/15">
              {pizzetas.map((item) => (
                <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1C1B18] leading-snug">
                      {item.name}
                    </div>
                    <div className="font-mono-tabular text-xs font-bold text-[#BA1F16]">
                      {formatARS(item.price)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickAddItem(item)}
                    className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold shrink-0 min-h-[36px]"
                  >
                    {addedFeedbackId === item.id ? 'Listo' : '+'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* PAPAS */}
          <div className="rounded-2xl border-2 border-[#0D4D2C] p-4 space-y-3 bg-[#FBF7EC]">
            <div className="flex items-center justify-between">
              <div className="inline-flex px-4 py-1 rounded-full bg-[#0D4D2C] text-[#FBF7EC]">
                <h2 className="font-display text-sm font-extrabold uppercase">Papas</h2>
              </div>
              <PapasArt className="w-11 h-11" />
            </div>
            <div className="divide-y divide-[#0D4D2C]/15">
              {papas.map((item) => (
                <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1C1B18] leading-snug">
                      {item.name}
                    </div>
                    <div className="font-mono-tabular text-xs font-bold text-[#BA1F16]">
                      {formatARS(item.price)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickAddItem(item)}
                    className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold shrink-0 min-h-[36px]"
                  >
                    {addedFeedbackId === item.id ? 'Listo' : '+'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* BEBIDAS */}
          <div className="rounded-2xl border-2 border-[#0D4D2C] p-4 space-y-3 bg-[#FBF7EC]">
            <div className="flex items-center justify-between">
              <div className="inline-flex px-4 py-1 rounded-full bg-[#0D4D2C] text-[#FBF7EC]">
                <h2 className="font-display text-sm font-extrabold uppercase">Bebidas</h2>
              </div>
              <BebidaCanArt className="w-11 h-11" />
            </div>
            <div className="divide-y divide-[#0D4D2C]/15">
              {bebidas.map((item) => (
                <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1C1B18] leading-snug">
                      {item.name}
                    </div>
                    <div className="font-mono-tabular text-xs font-bold text-[#BA1F16]">
                      {formatARS(item.price)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickAddItem(item)}
                    className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold shrink-0 min-h-[36px]"
                  >
                    {addedFeedbackId === item.id ? 'Listo' : '+'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Poster Footer Strip */}
        <footer className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#0D4D2C]/15">
          <CheckerboardGrid rows={2} cols={6} />
          <div className="flex items-center gap-3">
            <MountainPeaksSVG className="w-20 h-9" />
            <button
              type="button"
              onClick={() => setShowOriginalPoster(true)}
              className="text-xs font-semibold text-[#575247] hover:text-[#0D4D2C] underline flex items-center gap-1"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Ver carta impresa original</span>
            </button>
          </div>
          <CheckerboardGrid rows={2} cols={6} />
        </footer>
      </div>

      {/* CUSTOM SANDWICH BUILDER */}
      <CustomSandwichBuilder
        breads={breads}
        toppings={toppings}
        settings={settings}
        defaultBreadId={selectedBreadId}
        onAddToCart={onAddToCart}
      />

      {extrasModalItem && (
        <SandwichExtrasModal
          item={extrasModalItem}
          breads={breads}
          toppings={toppings}
          initialBreadId={selectedBreadId}
          onClose={() => setExtrasModalItem(null)}
          onAddToCart={onAddToCart}
        />
      )}

      {showOriginalPoster && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowOriginalPoster(false)}
        >
          <div
            className="bg-[#FBF7EC] border-2 border-[#0D4D2C] rounded-2xl max-w-xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#0D4D2C] uppercase">
                Carta Original · El Refugio
              </h3>
              <button
                type="button"
                onClick={() => setShowOriginalPoster(false)}
                className="p-1.5 rounded-lg hover:bg-[#F6F0DF]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src="/assets/aistudio/PHOTO-2026-11-28-11-36-17_7f82818f.jpg"
              alt="Carta original de El Refugio de sandwich y focaccias"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}

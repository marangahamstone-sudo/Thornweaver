import React, { useState } from 'react';
import {
  MERCHANT_ITEMS,
  ROSARY_NECKLACE_VALUE,
  type EconomyProgress,
  type MerchantItemDef,
} from '../game/economy';

interface MerchantModalProps {
  economy: EconomyProgress;
  onBuyItem: (id: MerchantItemDef['id']) => {
    ok: boolean;
    reason?: 'owned' | 'rosaries';
    upgradedMask?: boolean;
    upgradedSilk?: boolean;
  };
  onUnstringNecklace: () => { ok: boolean };
  onClose: () => void;
}

export const MerchantModal: React.FC<MerchantModalProps> = ({
  economy,
  onBuyItem,
  onUnstringNecklace,
  onClose,
}) => {
  const [notice, setNotice] = useState(
    'Mender Grindle: "Spool fragments, mask splinters, and satchel brass—traded fair for bright Rosaries!"'
  );

  const handleBuy = (item: MerchantItemDef) => {
    const res = onBuyItem(item.id);
    if (res.ok) {
      if (res.upgradedMask) {
        setNotice(`Purchased ${item.name} — 4 Shards bound! Maximum Masks permanently increased by +1.`);
      } else if (res.upgradedSilk) {
        setNotice(`Purchased ${item.name} — 4 Fragments woven! Maximum Silk Spool increased by +25.`);
      } else {
        setNotice(`Purchased ${item.name}. May it serve you deep in the Spire.`);
      }
    } else if (res.reason === 'rosaries') {
      setNotice(
        `Need ${item.cost - economy.looseRosaries} more loose Rosaries for ${item.name}.${
          economy.rosaryNecklaces > 0 ? ' You can unstring a Necklace below.' : ''
        }`
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="merchant-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a10]/88 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xs border border-[#c89e52]/65 bg-[#111420] p-6 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b3145] pb-4">
          <div className="flex items-center gap-3.5">
            {/* Mender Grindle Emblem */}
            <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
              <circle cx="24" cy="24" r="21" fill="#181c2b" stroke="#c89e52" strokeWidth="1.6" />
              <ellipse cx="24" cy="29" rx="11" ry="10" fill="#6b5130" stroke="#0d0f17" strokeWidth="1.6" />
              <circle cx="24" cy="18" r="7" fill="#dfd5c2" stroke="#0d0f17" strokeWidth="1.5" />
              <circle cx="21.5" cy="18" r="1.6" fill="#0d0f17" />
              <circle cx="26.5" cy="18" r="1.6" fill="#0d0f17" />
              <circle cx="35" cy="21" r="4" fill="#f7d674" stroke="#2a1d0b" strokeWidth="1.2" />
            </svg>
            <div>
              <h2
                id="merchant-modal-title"
                className="font-display text-xl font-semibold tracking-[0.16em] text-[#f3ede0]"
              >
                MENDER GRINDLE&apos;S PACK
              </h2>
              <p className="mt-0.5 text-xs text-[#a9a190]">
                Mask Shards ({economy.maskShards}/4) · Spool Fragments ({economy.spoolFragments}/4) · Explorer Gear
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right font-mono-num">
              <div className="text-sm font-semibold text-[#fda4af]">
                {economy.looseRosaries} <span className="text-xs font-normal text-[#c8bfae]">Rosaries</span>
              </div>
              {economy.rosaryNecklaces > 0 && (
                <div className="text-[11px] text-[#f2c96d]">
                  {economy.rosaryNecklaces} Strung Necklace{economy.rosaryNecklaces === 1 ? '' : 's'}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xs border border-[#3a4158] px-3.5 py-1.5 text-xs font-medium text-[#e3dbc9] hover:border-[#c89e52]"
            >
              Leave [Esc]
            </button>
          </div>
        </div>

        {/* Grindle Dialogue / Transaction Feedback */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xs border border-[#282e42] bg-[#161a28] px-3.5 py-2.5">
          <p className="text-xs italic text-[#e5dcc9]" role="status">
            {notice}
          </p>
          {economy.rosaryNecklaces > 0 && (
            <button
              type="button"
              onClick={() => {
                const res = onUnstringNecklace();
                if (res.ok) {
                  setNotice(`Snapped a Rosary Necklace (+${ROSARY_NECKLACE_VALUE} loose Rosaries).`);
                }
              }}
              className="cursor-pointer whitespace-nowrap rounded-xs border border-[#c89e52]/65 bg-[#2a2214] px-3 py-1 text-[11px] font-semibold text-[#f2c96d] hover:bg-[#3a2f1c]"
            >
              Unstring Necklace (+{ROSARY_NECKLACE_VALUE})
            </button>
          )}
        </div>

        {/* Wares Grid */}
        <div className="mt-4 grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
          {MERCHANT_ITEMS.map((item) => {
            const owned = economy.shopPurchasedIds.includes(item.id);
            const canAfford = economy.looseRosaries >= item.cost;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-xs border p-4 ${
                  owned
                    ? 'border-[#3a4158]/60 bg-[#121622] opacity-80'
                    : 'border-[#2f364b] bg-[#151927]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#f3ede0]">
                        {item.name}
                      </h3>
                      <div className="mt-0.5 text-[11px] font-medium" style={{ color: item.accent }}>
                        {item.subtitle}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#fda4af]">
                      {owned ? 'SOLD' : `${item.cost} Rosaries`}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#b2aa99]">{item.description}</p>
                </div>

                <div className="mt-4 flex justify-end">
                  {owned ? (
                    <span className="rounded-xs border border-[#3a4158] px-3 py-1.5 text-[11px] font-semibold tracking-wider text-[#9098af]">
                      ACQUIRED
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuy(item)}
                      className={`cursor-pointer rounded-xs border px-4 py-1.5 text-xs font-semibold transition-colors ${
                        canAfford
                          ? 'border-[#f2c96d]/80 bg-[#8d2c36] text-[#fbf6eb] hover:bg-[#a63540]'
                          : 'border-[#32384c] bg-[#181c2b] text-[#7a8298] hover:border-[#4b536e]'
                      }`}
                    >
                      Purchase · {item.cost}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

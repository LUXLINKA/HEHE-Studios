import { useRef, useState } from 'react';
import { Check, Download, RotateCcw, Upload, X } from 'lucide-react';
import { CAR_PARTS, PAINT_SWATCHES, PartId, SATSUMA_PARTS, SatsumaPartId } from '../game/types';

interface ServicePaperModalProps {
  mode: 'shop' | 'repair' | 'psk' | 'satsuma';
  money: number;
  fuel: number;
  engineHealth: number;
  ownedParts: PartId[];
  installedParts: PartId[];
  satsumaParts: SatsumaPartId[];
  inventoryParts: SatsumaPartId[];
  satsumaSkinEnabled: boolean;
  satsumaSkinUrl: string;
  satsumaSkinName: string;
  paintId: string;
  vehicleW12: boolean;
  vehicleGripTires: boolean;
  vehicleRaceLivery: boolean;
  vehicleGtWheels: boolean;
  vehicleGtSteering: boolean;
  vehicleGtSkin: boolean;
  onClose: () => void;
  onSubmitOrder: (opts: { fuel?: boolean; repair?: boolean; parts?: PartId[] }) => void;
  onToggleInstallPart: (partId: PartId) => void;
  onBuySatsumaPart: (partId: SatsumaPartId) => void;
  onInstallSatsumaPart: (partId: SatsumaPartId) => void;
  onToggleSatsumaSkin: () => void;
  onUploadSatsumaSkin: (dataUrl: string, fileName: string) => void;
  onResetSatsumaSkin: () => void;
  onBuyPaint: (paintId: string) => void;
  onBuyW12: () => void;
  onBuyGripTires: () => void;
  onBuyRaceLivery: () => void;
  onBuyGtWheels: () => void;
  onBuyGtSteering: () => void;
  onBuyGtSkin: () => void;
}

export function ServicePaperModal({
  mode,
  money,
  fuel,
  engineHealth,
  ownedParts,
  installedParts,
  satsumaParts,
  inventoryParts,
  satsumaSkinEnabled,
  satsumaSkinUrl,
  satsumaSkinName,
  paintId,
  vehicleW12,
  vehicleGripTires,
  vehicleRaceLivery,
  vehicleGtWheels,
  vehicleGtSteering,
  vehicleGtSkin,
  onClose,
  onSubmitOrder,
  onToggleInstallPart,
  onBuySatsumaPart,
  onInstallSatsumaPart,
  onToggleSatsumaSkin,
  onUploadSatsumaSkin,
  onResetSatsumaSkin,
  onBuyPaint,
  onBuyW12,
  onBuyGripTires,
  onBuyRaceLivery,
  onBuyGtWheels,
  onBuyGtSteering,
  onBuyGtSkin,
}: ServicePaperModalProps) {
  const [checkFuel, setCheckFuel] = useState(false);
  const [checkRepair, setCheckRepair] = useState(false);
  const [selectedParts, setSelectedParts] = useState<PartId[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSkinUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadSatsumaSkin(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const fuelCost = Math.max(0, Math.round((100 - fuel) * 1.1));
  const repairCost = engineHealth < 100 ? Math.max(40, Math.round((100 - engineHealth) * 2.2)) : 0;

  const togglePart = (id: PartId) => {
    setSelectedParts((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const partsTotal = selectedParts
    .filter((id) => !ownedParts.includes(id))
    .reduce((sum, id) => sum + (CAR_PARTS.find((p) => p.id === id)?.price ?? 0), 0);

  const total =
    (checkFuel && fuelCost > 0 ? fuelCost : 0) +
    (checkRepair && repairCost > 0 ? repairCost : 0) +
    partsTotal;

  const canAfford = total > 0 && money >= total;

  const handleSign = () => {
    if (!canAfford) return;
    onSubmitOrder({
      fuel: checkFuel && fuelCost > 0,
      repair: checkRepair && repairCost > 0,
      parts: selectedParts,
    });
    setCheckFuel(false);
    setCheckRepair(false);
    setSelectedParts([]);
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      {/* Tactile wooden clipboard backing */}
      <div
        className="relative max-w-lg w-full rounded-xl bg-[#5a3c24] p-3 pt-7 shadow-2xl border border-[#3a2515]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Metal clipboard clip */}
        <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-28 h-4 rounded bg-[#9aa0a6] border border-[#5d6368] shadow" />

        {/* Aged cream ruled paper sheet */}
        <div
          className="relative rounded-sm px-6 py-5 text-[#222428] max-h-[82vh] overflow-y-auto shadow-inner"
          style={{
            backgroundColor: '#f3ebd6',
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent, transparent 27px, rgba(78, 114, 152, 0.22) 27px, rgba(78, 114, 152, 0.22) 28px)',
            transform: 'rotate(-0.4deg)',
          }}
        >
          {/* Red notebook margin line */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 left-11 w-px"
            style={{ backgroundColor: 'rgba(182, 62, 54, 0.38)' }}
          />

          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1 rounded text-[#4a4842] hover:bg-black/10 cursor-pointer"
            aria-label="Put down paper"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header stamp */}
          <div className="pl-8 pb-3 border-b-2 border-[#2a2d32]">
            <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#5c5a52]">
              {mode === 'shop'
                ? "Teimo's Kyläkauppa · Order Form #1974"
                : mode === 'psk'
                ? 'PSK Highway Supermarket · Auto Parts Desk'
                : mode === 'satsuma'
                ? 'Satsuma AMP Build Sheet · Home Garage'
                : 'Mäkelä Korjaamo · Service Sheet'}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#1a1c20] mt-0.5">
              {mode === 'shop'
                ? 'Written Service Order'
                : mode === 'psk'
                ? 'Satsuma Parts Counter'
                : mode === 'satsuma'
                ? 'Craft & Upgrade Satsuma'
                : 'Repair & Upgrade Sheet'}
            </h2>
            <p className="text-[11px] text-[#4e4c45] mt-1 font-mono">
              {mode === 'shop'
                ? 'Pick goods off shelves with your hand. Tick services below:'
                : mode === 'psk'
                ? 'Buy parts here or scavenge them free inside village houses:'
                : mode === 'satsuma'
                ? `Installed ${satsumaParts.length} / ${SATSUMA_PARTS.length} parts · Battery required to drive:`
                : 'Tick work you want done on your vehicle:'}
            </p>
          </div>

          {/* Service checkboxes written on paper */}
          <div className="pl-8 mt-3 space-y-1.5 font-mono text-xs">
            {/* Satsuma Build & PSK Parts Sheet */}
            {(mode === 'psk' || mode === 'satsuma') && (
              <>
                <div className="pt-1 pb-1 text-[10px] tracking-[0.18em] uppercase text-[#66635a] border-b border-dashed border-[#66635a]/50">
                  {mode === 'psk' ? 'Available Satsuma Parts' : 'Assembly Checklist'}
                </div>
                {SATSUMA_PARTS.map((sp) => {
                  const fitted = satsumaParts.includes(sp.id);
                  const owned = inventoryParts.includes(sp.id);
                  return (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 py-1.5 px-1.5 rounded hover:bg-black/5"
                    >
                      <div className="flex items-start gap-2.5 flex-1">
                        <span
                          className="mt-0.5 w-3.5 h-3.5 rounded-sm border border-black/30 shrink-0"
                          style={{ backgroundColor: sp.color }}
                        />
                        <div>
                          <div className={`font-semibold leading-tight ${fitted ? 'line-through text-[#2d6a3e]' : ''}`}>
                            {sp.name}
                          </div>
                          <div className="text-[10px] text-[#5c5950] leading-snug">{sp.summary}</div>
                        </div>
                      </div>
                      {fitted ? (
                        <span className="px-2 py-0.5 text-[10px] border border-[#2d6a3e] text-[#2d6a3e] font-bold">
                          INSTALLED
                        </span>
                      ) : owned ? (
                        mode === 'satsuma' ? (
                          <button
                            onClick={() => onInstallSatsumaPart(sp.id)}
                            className="px-2.5 py-0.5 text-[10px] font-bold border border-[#1b4a80] text-[#1b4a80] hover:bg-[#1b4a80] hover:text-white cursor-pointer"
                          >
                            INSTALL
                          </button>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] border border-[#1b4a80] text-[#1b4a80] font-bold">
                            OWNED
                          </span>
                        )
                      ) : mode === 'psk' ? (
                        <button
                          onClick={() => onBuySatsumaPart(sp.id)}
                          disabled={money < sp.price}
                          className={`px-2 py-0.5 text-[10px] font-bold border whitespace-nowrap ${
                            money >= sp.price
                              ? 'border-[#8f241f] text-[#8f241f] hover:bg-[#8f241f] hover:text-white cursor-pointer'
                              : 'border-[#969288] text-[#969288] cursor-not-allowed'
                          }`}
                        >
                          Buy {sp.price} mk
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#6b675e] whitespace-nowrap">
                          {sp.source === 'teimo' ? 'Teimo / House' : 'PSK / House'}
                        </span>
                      )}
                    </div>
                  );
                })}
                {mode === 'satsuma' && (
                  <div className="mt-3 pt-3 border-t border-dashed border-[#66635a]/60 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] tracking-[0.18em] uppercase text-[#66635a] font-bold">
                        Satsuma UV Skin Template
                      </span>
                      <button
                        onClick={onToggleSatsumaSkin}
                        className={`px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                          satsumaSkinEnabled
                            ? 'border-[#2d6a3e] bg-[#2d6a3e]/15 text-[#2d6a3e]'
                            : 'border-[#66635a] text-[#66635a]'
                        }`}
                      >
                        {satsumaSkinEnabled ? 'SKIN ON' : 'SKIN OFF'}
                      </button>
                    </div>
                    <div className="flex items-start gap-3 p-2 rounded border border-[#2a2d32]/25 bg-black/5">
                      <img
                        src={satsumaSkinUrl}
                        alt="Satsuma UV body skin template"
                        className="w-24 h-24 object-contain bg-[#111317] rounded border border-black/30 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="text-[10px] font-semibold truncate text-[#1a1c20]" title={satsumaSkinName}>
                          Active: {satsumaSkinName}
                        </div>
                        <p className="text-[10px] text-[#55524a] leading-snug">
                          Mapped onto Satsuma hood, roof, doors, fenders, front &amp; rear panels. Upload any painted version of this template!
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2 py-1 text-[10px] font-bold border border-[#1b4a80] text-[#1b4a80] hover:bg-[#1b4a80] hover:text-white cursor-pointer flex items-center gap-1"
                          >
                            <Upload className="w-3 h-3" />
                            <span>Upload PNG</span>
                          </button>
                          <a
                            href={satsumaSkinUrl}
                            download="satsuma_template.png"
                            className="px-2 py-1 text-[10px] font-bold border border-[#2a2d32] text-[#2a2d32] hover:bg-[#2a2d32] hover:text-[#f3ebd6] flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </a>
                          {satsumaSkinName !== 'template_80b49b6a.png' && (
                            <button
                              onClick={onResetSatsumaSkin}
                              className="px-2 py-1 text-[10px] font-bold border border-[#8f241f] text-[#8f241f] hover:bg-[#8f241f] hover:text-white cursor-pointer flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleSkinUpload}
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
            {/* Fuel service */}
            {mode === 'shop' && (
              <label
                className={`flex items-center justify-between gap-2 py-1.5 px-1.5 rounded cursor-pointer ${
                  fuelCost > 0 ? 'hover:bg-black/5' : 'opacity-50 cursor-default'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    disabled={fuelCost === 0}
                    checked={checkFuel && fuelCost > 0}
                    onChange={() => setCheckFuel((v) => !v)}
                    className="sr-only"
                  />
                  <span className="w-4 h-4 border-[1.5px] border-[#25282c] flex items-center justify-center bg-[#f9f5ea] shrink-0">
                    {checkFuel && fuelCost > 0 && <Check className="w-3.5 h-3.5 text-[#1b4a80] stroke-[3]" />}
                  </span>
                  <span className="font-semibold">
                    Pump Fuel Fill-Up ({fuel}% → 100%)
                  </span>
                </span>
                <span className="font-semibold tabular-nums whitespace-nowrap">
                  {fuelCost === 0 ? 'FULL' : `${fuelCost} mk`}
                </span>
              </label>
            )}

            {/* Repair service */}
            {mode === 'repair' && (
              <label
                className={`flex items-center justify-between gap-2 py-1.5 px-1.5 rounded cursor-pointer ${
                  repairCost > 0 ? 'hover:bg-black/5' : 'opacity-50 cursor-default'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    disabled={repairCost === 0}
                    checked={checkRepair && repairCost > 0}
                    onChange={() => setCheckRepair((v) => !v)}
                    className="sr-only"
                  />
                  <span className="w-4 h-4 border-[1.5px] border-[#25282c] flex items-center justify-center bg-[#f9f5ea] shrink-0">
                    {checkRepair && repairCost > 0 && <Check className="w-3.5 h-3.5 text-[#1b4a80] stroke-[3]" />}
                  </span>
                  <span className="font-semibold">
                    Full Body &amp; Engine Repair ({engineHealth}% → 100%)
                  </span>
                </span>
                <span className="font-semibold tabular-nums whitespace-nowrap">
                  {repairCost === 0 ? 'OK' : `${repairCost} mk`}
                </span>
              </label>
            )}

            {(mode === 'shop' || mode === 'repair') && (
              <>
                <div className="pt-2 pb-1 text-[10px] tracking-[0.18em] uppercase text-[#66635a] border-b border-dashed border-[#66635a]/50">
                  {mode === 'shop' ? 'Catalog Parts & Upgrades (Mail Order)' : 'Parts & Installation'}
                </div>

                {CAR_PARTS.map((part) => {
                  const owned = ownedParts.includes(part.id);
                  const installed = installedParts.includes(part.id);
                  const checked = selectedParts.includes(part.id);
                  return (
                    <div
                      key={part.id}
                      className="flex items-center justify-between gap-2 py-1.5 px-1.5 rounded hover:bg-black/5"
                    >
                      <label className={`flex items-start gap-2.5 flex-1 ${owned ? 'cursor-default' : 'cursor-pointer'}`}>
                        {!owned && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePart(part.id)}
                            className="sr-only"
                          />
                        )}
                        <span className="mt-0.5 w-4 h-4 border-[1.5px] border-[#25282c] flex items-center justify-center bg-[#f9f5ea] shrink-0">
                          {owned ? (
                            <Check className="w-3.5 h-3.5 text-[#2d6a3e] stroke-[3]" />
                          ) : checked ? (
                            <Check className="w-3.5 h-3.5 text-[#1b4a80] stroke-[3]" />
                          ) : null}
                        </span>
                        <div>
                          <div className={`font-semibold leading-tight ${owned ? 'line-through text-[#5f5d55]' : ''}`}>
                            {part.name}
                          </div>
                          <div className="text-[10px] text-[#5c5950] leading-snug">{part.summary}</div>
                        </div>
                      </label>

                      {owned ? (
                        <button
                          onClick={() => onToggleInstallPart(part.id)}
                          className={`px-2 py-0.5 text-[10px] border cursor-pointer whitespace-nowrap ${
                            installed
                              ? 'border-[#2d6a3e] text-[#2d6a3e] font-bold'
                              : 'border-[#5a5850] text-[#45433d] hover:bg-black/10'
                          }`}
                        >
                          {installed ? 'FITTED' : 'FIT'}
                        </button>
                      ) : (
                        <span className="font-semibold tabular-nums whitespace-nowrap">{part.price} mk</span>
                      )}
                    </div>
                  );
                })}
              </>
            )}

            {/* Teimo quick Satsuma parts (Battery & Spark Plugs) */}
            {mode === 'shop' && (
              <div className="pt-2 border-t border-dashed border-[#66635a]/50 space-y-1">
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#66635a]">
                  Satsuma Shelf Parts (Teimo)
                </div>
                {SATSUMA_PARTS.filter((sp) => sp.source !== 'psk').map((sp) => {
                  const done = satsumaParts.includes(sp.id) || inventoryParts.includes(sp.id);
                  return (
                    <div key={sp.id} className="flex items-center justify-between gap-2 py-1 px-1.5">
                      <span className={`font-semibold ${done ? 'line-through text-[#5f5d55]' : ''}`}>{sp.name}</span>
                      {done ? (
                        <span className="text-[10px] text-[#2d6a3e] font-bold">OWNED</span>
                      ) : (
                        <button
                          onClick={() => onBuySatsumaPart(sp.id)}
                          disabled={money < sp.price}
                          className={`px-2 py-0.5 text-[10px] font-bold border ${
                            money >= sp.price
                              ? 'border-[#8f241f] text-[#8f241f] hover:bg-[#8f241f] hover:text-white cursor-pointer'
                              : 'border-[#969288] text-[#969288] cursor-not-allowed'
                          }`}
                        >
                          Buy {sp.price} mk
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Universal Engine & Racing Upgrades (fits every car) */}
            {mode === 'repair' && (
              <div className="pt-3 border-t border-dashed border-[#66635a]/50 space-y-1.5">
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#66635a]">
                  Universal Engine &amp; Racing Upgrades
                </div>

                {[
                  {
                    name: 'W12 Twin-Turbo Engine (~400 HP)',
                    desc: 'Fits every car in the game · massive speed & acceleration',
                    price: 250,
                    done: vehicleW12,
                    doneLabel: 'INSTALLED',
                    onBuy: onBuyW12,
                  },
                  {
                    name: 'High-Grip Racing Tires',
                    desc: 'Red-ring sport compound · superior asphalt & gravel grip',
                    price: 50,
                    done: vehicleGripTires,
                    doneLabel: 'FITTED',
                    onBuy: onBuyGripTires,
                  },
                  {
                    name: 'Special Racing Pattern (#74)',
                    desc: 'Twin racing stripes & side number roundels livery',
                    price: 50,
                    done: vehicleRaceLivery,
                    doneLabel: 'APPLIED',
                    onBuy: onBuyRaceLivery,
                  },
                  {
                    name: 'GT Gold Alloy Wheels',
                    desc: 'Multi-spoke motorsport gold rims for crisp stance',
                    price: 120,
                    done: vehicleGtWheels,
                    doneLabel: 'FITTED',
                    onBuy: onBuyGtWheels,
                  },
                  {
                    name: 'GT Sport Steering Wheel',
                    desc: 'Three-spoke brushed alloy & red-center steering wheel',
                    price: 65,
                    done: vehicleGtSteering,
                    doneLabel: 'INSTALLED',
                    onBuy: onBuyGtSteering,
                  },
                  {
                    name: 'GT Sport Skin & Rear Wing',
                    desc: 'GT side stripe accent & aerodynamic rear spoiler',
                    price: 95,
                    done: vehicleGtSkin,
                    doneLabel: 'APPLIED',
                    onBuy: onBuyGtSkin,
                  },
                ].map((upg) => (
                  <div key={upg.name} className="flex items-center justify-between gap-2 py-1.5 px-1.5 rounded hover:bg-black/5">
                    <div className="flex-1">
                      <div className={`font-semibold leading-tight ${upg.done ? 'text-[#2d6a3e]' : ''}`}>
                        {upg.name}
                      </div>
                      <div className="text-[10px] text-[#5c5950] leading-snug">{upg.desc}</div>
                    </div>
                    {upg.done ? (
                      <span className="px-2 py-0.5 text-[10px] border border-[#2d6a3e] text-[#2d6a3e] font-bold whitespace-nowrap">
                        {upg.doneLabel}
                      </span>
                    ) : (
                      <button
                        onClick={upg.onBuy}
                        disabled={money < upg.price}
                        className={`px-2 py-0.5 text-[10px] font-bold border whitespace-nowrap ${
                          money >= upg.price
                            ? 'border-[#8f241f] text-[#8f241f] hover:bg-[#8f241f] hover:text-white cursor-pointer'
                            : 'border-[#969288] text-[#969288] cursor-not-allowed'
                        }`}
                      >
                        Buy {upg.price} mk
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Paint swatches printed as ink chips on Repair Sheet */}
            {mode === 'repair' && (
              <div className="pt-3 border-t border-dashed border-[#66635a]/50">
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#66635a] mb-2">
                  Paint Booth Shades
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {PAINT_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      onClick={() => onBuyPaint(sw.id)}
                      className={`p-1.5 border text-left cursor-pointer transition-colors ${
                        paintId === sw.id
                          ? 'border-[#1b4a80] bg-[#1b4a80]/10'
                          : 'border-[#8a8577]/60 bg-white/40 hover:bg-white/70'
                      }`}
                    >
                      <div className="w-full h-3.5 border border-black/20 mb-1" style={{ backgroundColor: sw.hex }} />
                      <div className="text-[10px] font-semibold truncate leading-none">{sw.name}</div>
                      <div className="text-[9px] text-[#5c5950] mt-0.5">{sw.price === 0 ? 'Free' : `${sw.price} mk`}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Total, wallet balance, signature line & ink stamp button */}
          <div className="pl-8 mt-4 pt-3 border-t-2 border-[#2a2d32] flex items-end justify-between gap-3 font-mono">
            <div>
              <div className="text-[10px] uppercase text-[#5c5a52]">Wallet: {money} mk</div>
              {(mode === 'shop' || mode === 'repair') && (
                <div className="text-base font-bold text-[#1a1c20]">
                  Total: <span className="tabular-nums underline decoration-double">{total} mk</span>
                </div>
              )}
            </div>
            {(mode === 'shop' || mode === 'repair') ? (
              <button
                disabled={!canAfford}
                onClick={handleSign}
                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border-2 -rotate-1 transition-colors ${
                  canAfford
                    ? 'border-[#8f241f] text-[#8f241f] bg-[#8f241f]/8 hover:bg-[#8f241f] hover:text-[#f6f1e6] cursor-pointer'
                    : 'border-[#969288] text-[#969288] cursor-not-allowed'
                }`}
              >
                {total === 0 ? 'Tick Items' : canAfford ? 'Sign & Order' : 'Not Enough mk'}
              </button>
            ) : (
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider border-2 border-[#2a2d32] text-[#2a2d32] hover:bg-[#2a2d32] hover:text-[#f6f1e6] cursor-pointer"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

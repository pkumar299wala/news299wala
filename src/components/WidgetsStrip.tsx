import React, { useEffect, useState } from 'react';
import { CloudSun, Coins, Sparkles, Trophy } from 'lucide-react';
import { getWidgetDataForState } from '../data/statesAndTranslations';

interface WidgetsStripProps {
  selectedState: string;
}

export const WidgetsStrip: React.FC<WidgetsStripProps> = ({ selectedState }) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 3);
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const base = getWidgetDataForState(selectedState);
  const cricketUpdates = [
    base.cricket,
    'IND 291/4 (45.1 ov) · Live',
    'IND 298/4 (46.0 ov) · Live',
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <Trophy className="w-5 h-5 text-red-600 shrink-0" />
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-neutral-500">Cricket Live Score</div>
          <div className="text-xs sm:text-sm font-bold text-neutral-950 truncate tabular-nums">
            {cricketUpdates[tick]}
          </div>
        </div>
      </div>

      <div className="bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <CloudSun className="w-5 h-5 text-red-600 shrink-0" />
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-neutral-500">Mausam / Weather</div>
          <div className="text-xs sm:text-sm font-bold text-neutral-950 truncate">
            {base.mausam}
          </div>
        </div>
      </div>

      <div className="bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <Sparkles className="w-5 h-5 text-red-600 shrink-0" />
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-neutral-500">Aaj Ka Rashifal</div>
          <div className="text-xs sm:text-sm font-bold text-neutral-950 truncate">
            {base.rashifal}
          </div>
        </div>
      </div>

      <div className="bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <Coins className="w-5 h-5 text-red-600 shrink-0" />
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-neutral-500">Sona / Petrol Rate</div>
          <div className="text-xs sm:text-sm font-bold text-neutral-950 truncate tabular-nums">
            {base.rates}
          </div>
        </div>
      </div>
    </div>
  );
};

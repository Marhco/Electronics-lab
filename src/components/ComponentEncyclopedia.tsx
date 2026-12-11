import React, { useState, useMemo } from 'react';
import { Search, ShoppingCart, Cpu, FileText } from 'lucide-react';
import { COMPONENT_CATALOG, COMPONENT_CATEGORIES } from '../data/componentCatalog';
import { ComponentDefinition } from '../types/electronics';
import { ComponentGraphic } from './ComponentGraphic';

interface ComponentEncyclopediaProps {
  onInspectComponentDetail: (
    def: ComponentDefinition,
    tab?: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing'
  ) => void;
}

export const ComponentEncyclopedia: React.FC<ComponentEncyclopediaProps> = ({
  onInspectComponentDetail,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('All');

  const playableCategories = COMPONENT_CATEGORIES.filter(
    (c) => c !== 'Wiring' && c !== 'Diagnostic Equipment'
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPONENT_CATALOG.filter((c) => {
      if (selectedCat !== 'All' && c.category !== selectedCat) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.partNumber.toLowerCase().includes(q) ||
        c.manufacturer.toLowerCase().includes(q) ||
        c.subcategory.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q)
      );
    });
  }, [query, selectedCat]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0E] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Search */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#262B35]">
          <div>
            <h1 className="text-xl font-semibold text-white">Component Encyclopedia</h1>
            <p className="text-xs text-[#94A3B8] mt-1">
              Reference library of electronic components, pinouts, testing steps, and Canadian supplier links. To add a part to your personal inventory, take a picture of it in Circuit Builder.
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search part number, name, package…"
              className="w-full pl-9 pr-3 py-2 bg-[#14171D] border border-[#2C3340] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setSelectedCat('All')}
            className={`px-3 py-1.5 text-xs font-medium border cursor-pointer whitespace-nowrap ${
              selectedCat === 'All'
                ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                : 'bg-[#14171D] text-[#CBD5E1] border-[#262B35] hover:border-[#4B5568]'
            }`}
          >
            All Components ({COMPONENT_CATALOG.length})
          </button>
          {playableCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-3 py-1.5 text-xs font-medium border cursor-pointer whitespace-nowrap ${
                selectedCat === cat
                  ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                  : 'bg-[#14171D] text-[#CBD5E1] border-[#262B35] hover:border-[#4B5568]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Component Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((comp) => (
            <div
              key={comp.typeId}
              className="bg-[#121419] border border-[#262B35] hover:border-[#FACC15]/60 transition-colors flex flex-col"
            >
              <div
                onClick={() => onInspectComponentDetail(comp, 'overview')}
                className="p-4 flex items-start gap-4 cursor-pointer"
              >
                <div className="w-20 h-20 shrink-0 bg-[#0B0C0E] border border-[#232833] flex items-center justify-center">
                  <svg viewBox="-72 -60 144 120" className="w-16 h-16">
                    <ComponentGraphic
                      def={comp}
                      props={comp.defaultProps}
                      viewMode="realistic"
                    />
                  </svg>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    {comp.category} ·{' '}
                    <span className="font-mono text-[#FACC15]">{comp.partNumber}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white leading-snug">{comp.name}</h3>
                  <div className="text-[11px] font-mono text-[#64748B]">
                    {comp.manufacturer} · {comp.packageType}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] pt-1">
                    {comp.simulationSupport === 'full'
                      ? 'Full MNA Simulation'
                      : comp.simulationSupport === 'simplified'
                      ? 'Simplified Behavioural Model'
                      : 'Educational Inspection Only'}
                  </div>
                </div>
              </div>

              <p className="px-4 pb-3 text-xs text-[#CBD5E1] leading-relaxed line-clamp-2 flex-1">
                {comp.summary}
              </p>

              <div className="px-3 py-2 border-t border-[#232833] bg-[#15181F] flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onInspectComponentDetail(comp, 'overview')}
                    className="flex items-center gap-1 px-2 py-1 text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer"
                  >
                    <FileText className="w-3 h-3" /> Specs
                  </button>
                  <button
                    onClick={() => onInspectComponentDetail(comp, 'pinout')}
                    className="flex items-center gap-1 px-2 py-1 text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer"
                  >
                    <Cpu className="w-3 h-3" /> Pinout
                  </button>
                  <button
                    onClick={() => onInspectComponentDetail(comp, 'purchasing')}
                    className="flex items-center gap-1 px-2 py-1 text-[#FACC15] hover:underline cursor-pointer"
                  >
                    <ShoppingCart className="w-3 h-3" /> Buy
                  </button>
                </div>
                <button
                  onClick={() => onInspectComponentDetail(comp, 'overview')}
                  className="px-2.5 py-1 border border-[#323948] text-[#E2E8F0] hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer whitespace-nowrap"
                >
                  Learn More
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

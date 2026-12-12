import React from 'react';
import { ArrowRight, Eye, ShieldCheck } from 'lucide-react';
import { FeatureAccessResolution, ModuleId } from '../types/electronics';

interface FeatureGateBannerProps {
  resolution: FeatureAccessResolution;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
  compact?: boolean;
  customMessage?: string;
}

/**
 * Calm, inline contextual add-on discovery strip.
 * Never opens blocking popups or interrupts an active circuit build.
 */
export const FeatureGateBanner: React.FC<FeatureGateBannerProps> = ({
  resolution,
  onOpenMarketplace,
  compact = false,
  customMessage,
}) => {
  if (resolution.access === 'full') return null;

  const moduleName = resolution.requiredModuleName ?? 'Add-On Module';
  const expired = resolution.isExpiredFallback;
  const text = customMessage ?? resolution.previewSummary;

  return (
    <div
      className={`border border-[#2E3545] bg-[#141820] flex flex-wrap items-center justify-between gap-3 ${
        compact ? 'px-3 py-2 text-[11px]' : 'px-4 py-2.5 text-xs'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {expired ? (
          <ShieldCheck className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
        ) : (
          <Eye className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 leading-relaxed">
          <span className="font-mono font-semibold text-[#FACC15] mr-2">
            {expired
              ? `${moduleName} Plan Expired · All Files Preserved`
              : `${moduleName} · Interactive Preview`}
          </span>
          <span className="text-[#CBD5E1]">{text}</span>
        </div>
      </div>

      <button
        onClick={() => onOpenMarketplace(resolution.requiredModuleId)}
        className="flex items-center gap-1.5 px-3 py-1.5 border border-[#FACC15]/70 text-[#FACC15] hover:bg-[#FACC15] hover:text-[#0B0C0E] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {expired ? `Renew ${moduleName}` : `View ${moduleName}`}
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

import React, { useState } from 'react';
import { X, ExternalLink, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { ComponentDefinition, PinDefinition } from '../types/electronics';
import { buildSupplierReferences } from '../utils/suppliers';
import { ComponentGraphic } from './ComponentGraphic';

interface ComponentDetailModalProps {
  component: ComponentDefinition;
  initialTab?: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing';
  supplierRegion: 'CA' | 'US' | 'UK';
  onClose: () => void;
  onAddToWorkbench?: (typeId: string) => void;
}

export const ComponentDetailModal: React.FC<ComponentDetailModalProps> = ({
  component,
  initialTab = 'overview',
  supplierRegion,
  onClose,
  onAddToWorkbench,
}) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [hoveredPin, setHoveredPin] = useState<PinDefinition | null>(
    component.pins[0] ?? null
  );

  const suppliers = buildSupplierReferences(
    component.partNumber,
    component.manufacturer,
    component.name,
    supplierRegion
  );

  const tabs: { id: typeof activeTab; label: string }[] = [
    { id: 'overview', label: 'Overview & Specs' },
    { id: 'pinout', label: 'Interactive Pinout' },
    { id: 'operation', label: 'Internal Operation' },
    { id: 'testing', label: 'Testing & Failures' },
    { id: 'purchasing', label: 'Replacements & Purchasing' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-[#121419] border border-[#2C3340] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#262B35] bg-[#161920]">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <span>{component.category}</span>
              <span>·</span>
              <span>{component.subcategory}</span>
              <span>·</span>
              <span className="font-mono text-[#FACC15]">{component.partNumber}</span>
            </div>
            <h2 className="text-lg font-semibold text-white mt-1">{component.name}</h2>
            <div className="text-xs text-[#94A3B8] mt-1 font-mono">
              {component.manufacturer} · Package: {component.packageType} · {component.dimensionsMm}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onAddToWorkbench && (
              <button
                onClick={() => {
                  onAddToWorkbench(component.typeId);
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-[#FACC15] text-[#0B0C0E] hover:bg-[#FDE047] transition-colors cursor-pointer whitespace-nowrap"
              >
                Place on Workbench
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close component reference"
              className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#232833] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1 px-6 border-b border-[#262B35] bg-[#14171D] overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? 'border-[#FACC15] text-[#FACC15]'
                  : 'border-transparent text-[#94A3B8] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold text-[#94A3B8] mb-1.5">Overview</h3>
                    <p className="text-[#E2E8F0] leading-relaxed">{component.summary}</p>
                    <p className="text-[#94A3B8] mt-2 leading-relaxed">
                      <strong className="text-[#CBD5E1]">Primary Role:</strong> {component.mainFunction}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Technical Specifications</h3>
                    <div className="border border-[#262B35] divide-y divide-[#232833]">
                      {component.keySpecs.map((spec) => (
                        <div key={spec.label} className="flex items-center justify-between px-3.5 py-2 text-xs">
                          <span className="text-[#94A3B8]">{spec.label}</span>
                          <span className="font-mono text-white">
                            {spec.value}{' '}
                            {spec.unit && <span className="text-[#94A3B8]">{spec.unit}</span>}
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between px-3.5 py-2 text-xs">
                        <span className="text-[#94A3B8]">Physical Package</span>
                        <span className="font-mono text-white">{component.packageType}</span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2 text-xs">
                        <span className="text-[#94A3B8]">Dimensions</span>
                        <span className="font-mono text-white">{component.dimensionsMm}</span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2 text-xs">
                        <span className="text-[#94A3B8]">Simulation Support</span>
                        <span className="font-mono text-[#FACC15]">
                          {component.simulationSupport === 'full'
                            ? 'Full MNA Simulation'
                            : component.simulationSupport === 'simplified'
                            ? 'Simplified Behavioural Model'
                            : 'Educational Inspection Only'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Component Visual Preview */}
                <div className="space-y-4">
                  <div className="border border-[#262B35] bg-[#0D0F13] p-4 flex flex-col items-center">
                    <span className="text-[11px] text-[#64748B] self-start mb-2">Realistic Package View</span>
                    <svg viewBox="-80 -65 160 130" className="w-40 h-32">
                      <ComponentGraphic
                        def={component}
                        props={component.defaultProps}
                        viewMode="realistic"
                      />
                    </svg>
                    <span className="text-[11px] font-mono text-[#94A3B8] mt-1">
                      {component.partNumber}
                    </span>
                  </div>

                  <div className="border border-[#262B35] bg-[#161920] p-3.5 text-xs space-y-1.5">
                    <div className="font-medium text-white">Simulation Notes</div>
                    <p className="text-[#94A3B8] leading-relaxed">{component.simulationNotes}</p>
                  </div>
                </div>
              </div>

              {/* Physical Identification */}
              <div className="border-t border-[#262B35] pt-5">
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-3">Physical Identification</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="border border-[#262B35] p-3.5 bg-[#15181F]">
                    <div className="text-[#FACC15] font-medium mb-1">Visual Cues</div>
                    <p className="text-[#CBD5E1] leading-relaxed">{component.physicalIdentification.visualCues}</p>
                  </div>
                  <div className="border border-[#262B35] p-3.5 bg-[#15181F]">
                    <div className="text-[#FACC15] font-medium mb-1">Markings & Codes</div>
                    <p className="text-[#CBD5E1] leading-relaxed">{component.physicalIdentification.markings}</p>
                  </div>
                  <div className="border border-[#262B35] p-3.5 bg-[#15181F]">
                    <div className="text-[#FACC15] font-medium mb-1">Polarity & Orientation</div>
                    <p className="text-[#CBD5E1] leading-relaxed">{component.physicalIdentification.polarityIndicator}</p>
                  </div>
                  <div className="border border-[#262B35] p-3.5 bg-[#15181F]">
                    <div className="text-[#FACC15] font-medium mb-1">Pin Numbering</div>
                    <p className="text-[#CBD5E1] leading-relaxed">{component.physicalIdentification.pinNumberingRule}</p>
                  </div>
                </div>
              </div>

              {/* Verified Documentation Links */}
              <div className="border-t border-[#262B35] pt-5">
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2.5">Documentation & Datasheets</h3>
                <div className="space-y-2">
                  {component.documentation.map((doc) => (
                    <a
                      key={doc.title}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between px-3.5 py-2.5 border border-[#262B35] bg-[#15181F] hover:border-[#FACC15]/60 transition-colors"
                    >
                      <div>
                        <div className="text-xs font-medium text-white">{doc.title}</div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {doc.type} · {doc.verifiedSource}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'pinout' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-[#262B35] bg-[#0D0F13] p-5 flex flex-col items-center justify-center">
                <div className="text-xs text-[#94A3B8] mb-3">
                  Hover or click any pin terminal to inspect its function
                </div>
                <svg viewBox="-110 -85 220 170" className="w-full max-w-[320px] h-64">
                  <ComponentGraphic
                    def={component}
                    props={component.defaultProps}
                    viewMode="realistic"
                  />
                  {component.pins.map((pin) => {
                    const isActive = hoveredPin?.id === pin.id;
                    return (
                      <g
                        key={pin.id}
                        onMouseEnter={() => setHoveredPin(pin)}
                        onClick={() => setHoveredPin(pin)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={pin.dx}
                          cy={pin.dy}
                          r={isActive ? 9 : 6.5}
                          fill={isActive ? '#FACC15' : '#1E293B'}
                          stroke="#FACC15"
                          strokeWidth={1.8}
                        />
                        <text
                          x={pin.dx}
                          y={pin.dy + 3}
                          textAnchor="middle"
                          fill={isActive ? '#0B0C0E' : '#F8FAFC'}
                          fontSize={7.5}
                          fontWeight={700}
                          fontFamily="IBM Plex Mono"
                        >
                          {pin.number}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="space-y-3">
                {hoveredPin && (
                  <div className="border border-[#FACC15]/50 bg-[#181C24] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#FACC15]">
                        Pin {hoveredPin.number} — {hoveredPin.label}
                      </span>
                      <span className="text-[#94A3B8] capitalize">{hoveredPin.role}</span>
                    </div>
                    <p className="text-xs text-[#E2E8F0] mt-2 leading-relaxed">
                      {hoveredPin.description}
                    </p>
                  </div>
                )}

                <div className="border border-[#262B35] divide-y divide-[#232833]">
                  {component.pins.map((pin) => (
                    <button
                      key={pin.id}
                      onMouseEnter={() => setHoveredPin(pin)}
                      onClick={() => setHoveredPin(pin)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-start gap-3 text-xs transition-colors cursor-pointer ${
                        hoveredPin?.id === pin.id ? 'bg-[#1D222D]' : 'hover:bg-[#171A21]'
                      }`}
                    >
                      <span className="font-mono text-[#FACC15] w-10 shrink-0">
                        #{pin.number}
                      </span>
                      <span className="font-mono text-white w-14 shrink-0">{pin.label}</span>
                      <span className="text-[#94A3B8] flex-1">{pin.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'operation' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Internal Operation Principle</h3>
                <p className="text-[#E2E8F0] leading-relaxed">{component.internalOperation}</p>
              </div>

              {/* Clean Technical SVG Internal Structure Diagram */}
              <div className="border border-[#262B35] bg-[#0D0F13] p-5">
                <div className="text-[11px] font-mono text-[#94A3B8] mb-3">
                  Internal Functional Diagram · {component.name}
                </div>
                <svg viewBox="0 0 600 180" className="w-full h-44">
                  <rect x={10} y={10} width={580} height={160} fill="#11141B" stroke="#262B35" />
                  {component.internalDiagramType === 'diode' || component.internalDiagramType === 'led' ? (
                    <g>
                      <line x1={60} y1={90} x2={180} y2={90} stroke="#CBD5E1" strokeWidth={2.5} />
                      <rect x={180} y={45} width={110} height={90} fill="#7F1D1D" stroke="#EF4444" strokeWidth={1.5} />
                      <rect x={290} y={45} width={20} height={90} fill="#334155" stroke="#FACC15" strokeDasharray="3 3" />
                      <rect x={310} y={45} width={110} height={90} fill="#1E3A8A" stroke="#3B82F6" strokeWidth={1.5} />
                      <line x1={420} y1={90} x2={540} y2={90} stroke="#CBD5E1" strokeWidth={2.5} />
                      <text x={235} y={94} textAnchor="middle" fill="#FCA5A5" fontSize={13} fontFamily="IBM Plex Mono">P-Type (+)</text>
                      <text x={365} y={94} textAnchor="middle" fill="#93C5FD" fontSize={13} fontFamily="IBM Plex Mono">N-Type (−)</text>
                      <text x={300} y={32} textAnchor="middle" fill="#FACC15" fontSize={10} fontFamily="IBM Plex Mono">Depletion Barrier (Vf)</text>
                      <text x={115} y={80} textAnchor="middle" fill="#E2E8F0" fontSize={11} fontFamily="IBM Plex Mono">Anode (A)</text>
                      <text x={485} y={80} textAnchor="middle" fill="#E2E8F0" fontSize={11} fontFamily="IBM Plex Mono">Cathode (K)</text>
                    </g>
                  ) : component.internalDiagramType === 'mosfet' ? (
                    <g>
                      <rect x={160} y={40} width={280} height={100} fill="#172554" stroke="#60A5FA" />
                      <rect x={220} y={40} width={160} height={14} fill="#FACC15" opacity={0.35} stroke="#FACC15" />
                      <rect x={180} y={40} width={45} height={34} fill="#14532D" stroke="#4ADE80" />
                      <rect x={375} y={40} width={45} height={34} fill="#14532D" stroke="#4ADE80" />
                      <text x={202} y={60} textAnchor="middle" fill="#86EFAC" fontSize={10} fontFamily="IBM Plex Mono">N+ Src</text>
                      <text x={397} y={60} textAnchor="middle" fill="#86EFAC" fontSize={10} fontFamily="IBM Plex Mono">N+ Drn</text>
                      <text x={300} y={32} textAnchor="middle" fill="#FACC15" fontSize={11} fontFamily="IBM Plex Mono">Insulated SiO₂ Gate (VGS ≥ Vth forms N-Channel)</text>
                      <text x={300} y={108} textAnchor="middle" fill="#93C5FD" fontSize={12} fontFamily="IBM Plex Mono">P-Substrate Body</text>
                    </g>
                  ) : component.internalDiagramType === 'capacitor' ? (
                    <g>
                      <line x1={80} y1={90} x2={250} y2={90} stroke="#CBD5E1" strokeWidth={3} />
                      <rect x={250} y={35} width={16} height={110} fill="#94A3B8" />
                      <rect x={266} y={35} width={68} height={110} fill="#1E293B" stroke="#FACC15" strokeDasharray="4 3" />
                      <rect x={334} y={35} width={16} height={110} fill="#94A3B8" />
                      <line x1={350} y1={90} x2={520} y2={90} stroke="#CBD5E1" strokeWidth={3} />
                      <text x={300} y={92} textAnchor="middle" fill="#FACC15" fontSize={11} fontFamily="IBM Plex Mono">Dielectric</text>
                      <text x={300} y={108} textAnchor="middle" fill="#94A3B8" fontSize={10} fontFamily="IBM Plex Mono">Q = C · V</text>
                    </g>
                  ) : (
                    <g>
                      <rect x={140} y={42} width={320} height={96} fill="#181C24" stroke="#475569" strokeWidth={1.5} />
                      <line x1={60} y1={90} x2={140} y2={90} stroke="#FACC15" strokeWidth={2.5} />
                      <line x1={460} y1={90} x2={540} y2={90} stroke="#CBD5E1" strokeWidth={2.5} />
                      <text x={300} y={84} textAnchor="middle" fill="#F8FAFC" fontSize={13} fontWeight={600} fontFamily="IBM Plex Mono">
                        {component.shortName}
                      </text>
                      <text x={300} y={106} textAnchor="middle" fill="#94A3B8" fontSize={10.5} fontFamily="IBM Plex Mono">
                        {component.packageType} · {component.partNumber}
                      </text>
                    </g>
                  )}
                </svg>
              </div>
            </div>
          )}

          {activeTab === 'testing' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-semibold text-[#FACC15] mb-3 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Bench Testing Procedure
                </h3>
                <ol className="space-y-2.5 text-xs text-[#E2E8F0]">
                  {component.testingProcedure.map((step, i) => (
                    <li key={i} className="flex gap-2.5 border border-[#262B35] bg-[#15181F] p-3">
                      <span className="font-mono text-[#FACC15] shrink-0">0{i + 1}.</span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-rose-400 mb-3 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Common Failure Symptoms
                </h3>
                <ul className="space-y-2.5 text-xs text-[#E2E8F0]">
                  {component.commonFailures.map((fail, i) => (
                    <li key={i} className="border border-[#262B35] bg-[#15181F] p-3 leading-relaxed">
                      {fail}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'purchasing' && (
            <div className="space-y-6">
              {/* Replacement Comparison Table */}
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">
                  Exact & Compatible Replacements (Verified Parameter Comparison)
                </h3>
                {component.replacements.length === 0 ? (
                  <div className="border border-[#262B35] bg-[#15181F] p-4 text-xs text-[#94A3B8]">
                    This component is platform/socket-specific. Match exact motherboard QVL and voltage specifications before sourcing a replacement.
                  </div>
                ) : (
                  <div className="border border-[#262B35] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#161920] text-[#94A3B8] border-b border-[#262B35]">
                        <tr>
                          <th className="px-3 py-2 font-medium">Part Number</th>
                          <th className="px-3 py-2 font-medium">Manufacturer</th>
                          <th className="px-3 py-2 font-medium">Match</th>
                          <th className="px-3 py-2 font-medium">Package / Rating</th>
                          <th className="px-3 py-2 font-medium">Pinout</th>
                          <th className="px-3 py-2 font-medium">Engineering Comparison</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#232833]">
                        {component.replacements.map((rep) => (
                          <tr key={rep.partNumber} className="hover:bg-[#171A22]">
                            <td className="px-3 py-2.5 font-mono text-[#FACC15]">{rep.partNumber}</td>
                            <td className="px-3 py-2.5 text-[#E2E8F0]">{rep.manufacturer}</td>
                            <td className="px-3 py-2.5">
                              <span className={rep.matchType === 'exact' ? 'text-emerald-400' : 'text-amber-300'}>
                                {rep.matchType === 'exact' ? 'Exact Match' : 'Compatible Alt'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[#CBD5E1]">
                              {rep.packageType} · {rep.voltageRating}
                            </td>
                            <td className="px-3 py-2.5">
                              {rep.pinoutCompatible ? (
                                <span className="text-emerald-400">Pin-Compatible</span>
                              ) : (
                                <span className="text-rose-400">Verify Pinout</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-[#94A3B8]">{rep.keyDifference}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Reputable Suppliers (Canadian First) */}
              <div>
                <div className="flex items-start gap-2 p-3 border border-[#262B35] bg-[#15181F] text-xs text-[#94A3B8] mb-3">
                  <Info className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                  <span>
                    Live distributor inventory and unit pricing are not fetched in offline mode and are never fabricated. Use these verified part-number search links for current {supplierRegion === 'CA' ? 'CAD' : supplierRegion === 'UK' ? 'GBP' : 'USD'} pricing, MOQ, and stock levels.
                  </span>
                </div>

                <div className="border border-[#262B35] divide-y divide-[#232833]">
                  {suppliers.map((sup) => (
                    <div
                      key={sup.supplierName}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-[#171A22]"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{sup.supplierName}</span>
                          <span className="text-[#475569]">·</span>
                          <span className="text-[#94A3B8]">{sup.region} ({sup.currency})</span>
                          <span className="text-[#475569]">·</span>
                          <span className="font-mono text-[#FACC15]">{sup.partNumber}</span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {sup.pricingStatus} · {sup.retrievedNote}
                        </div>
                      </div>
                      <a
                        href={sup.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#384152] text-[#E2E8F0] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors shrink-0 whitespace-nowrap"
                      >
                        Search Supplier
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

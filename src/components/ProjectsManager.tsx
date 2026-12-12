import React, { useState } from 'react';
import {
  FolderPlus,
  Copy,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  FileImage,
  FolderOpen,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { ElectronicsProject, ModuleId } from '../types/electronics';
import { getComponentDef } from '../data/componentCatalog';
import { getPinPositionById } from '../engine/connectionManager';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { FeatureGateBanner } from './FeatureGateBanner';

interface ProjectsManagerProps {
  projects: ElectronicsProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, category: string, description: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProject: (project: ElectronicsProject) => void;
  onUpdateActiveNotes: (notes: string) => void;
  onOpenInBuilder: (id: string) => void;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
}

export const ProjectsManager: React.FC<ProjectsManagerProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProject,
  onUpdateActiveNotes,
  onOpenInBuilder,
  onOpenMarketplace,
}) => {
  const { checkFeature, expiredGrants } = useEntitlements();
  const proExportAccess = checkFeature('pro.bom_svg_export');
  const canProExport = proExportAccess.access === 'full';

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('DC Experiments');
  const [newDesc, setNewDesc] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [exportPreviewKind, setExportPreviewKind] = useState<'csv' | 'svg' | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateProject(newName.trim(), newCategory, newDesc.trim());
    setNewName('');
    setNewDesc('');
  };

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = (proj: ElectronicsProject) => {
    downloadBlob(
      JSON.stringify(proj, null, 2),
      `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.elab.json`,
      'application/json'
    );
  };

  const handleExportBomCsv = (proj: ElectronicsProject) => {
    const counts = new Map<string, { qty: number; designators: string[] }>();
    for (const c of proj.components) {
      const cur = counts.get(c.typeId) ?? { qty: 0, designators: [] };
      cur.qty++;
      cur.designators.push(c.designator);
      counts.set(c.typeId, cur);
    }

    const rows = [
      ['Quantity', 'Designators', 'Component Name', 'Manufacturer', 'Part Number', 'Package', 'DigiKey Canada Search'].join(','),
    ];
    for (const [typeId, info] of counts.entries()) {
      const def = getComponentDef(typeId);
      const pn = def?.partNumber ?? typeId;
      const url = `https://www.digikey.ca/en/products/result?keywords=${encodeURIComponent(pn)}`;
      rows.push(
        [
          info.qty,
          `"${info.designators.join(' ')}"`,
          `"${def?.name ?? typeId}"`,
          `"${def?.manufacturer ?? 'Unknown'}"`,
          `"${pn}"`,
          `"${def?.packageType ?? ''}"`,
          `"${url}"`,
        ].join(',')
      );
    }

    downloadBlob(
      rows.join('\n'),
      `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_BOM.csv`,
      'text/csv'
    );
  };

  const handleExportSvg = (proj: ElectronicsProject) => {
    const wiresSvg = proj.wires
      .map((w) => {
        const p1 = getPinPositionById(proj.components, w.fromComponentId, w.fromPinId);
        const p2 = getPinPositionById(proj.components, w.toComponentId, w.toPinId);
        if (!p1 || !p2) return '';
        const pts = [p1, ...w.waypoints, p2].map((p) => `${p.x},${p.y}`).join(' ');
        return `<polyline points="${pts}" fill="none" stroke="${w.color}" stroke-width="3" />`;
      })
      .join('\n');

    const compsSvg = proj.components
      .map((c) => {
        const def = getComponentDef(c.typeId);
        const w = def?.width ?? 80;
        const h = def?.height ?? 50;
        return `<g transform="translate(${c.x},${c.y}) rotate(${c.rotation})">
          <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#181C24" stroke="#FACC15" stroke-width="1.5"/>
          <text x="0" y="4" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-size="11">${c.designator} (${def?.shortName ?? c.typeId})</text>
        </g>`;
      })
      .join('\n');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 680" style="background:#0B0C0E">
      <text x="24" y="30" fill="#FACC15" font-family="monospace" font-size="14">${proj.name} — Electronics Lab Export</text>
      ${wiresSvg}
      ${compsSvg}
    </svg>`;

    downloadBlob(
      svg,
      `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_diagram.svg`,
      'image/svg+xml'
    );
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as ElectronicsProject;
        if (!parsed.name || !Array.isArray(parsed.components) || !Array.isArray(parsed.wires)) {
          throw new Error('Invalid Electronics Lab project structure.');
        }
        onImportProject({
          ...parsed,
          id: `proj_${Date.now()}`,
          updatedAt: new Date().toLocaleString(),
          testHistory: Array.isArray(parsed.testHistory) ? parsed.testHistory : [],
          uploadedPhotos: Array.isArray(parsed.uploadedPhotos) ? parsed.uploadedPhotos : [],
          notes: parsed.notes ?? '',
        });
        setImportError(null);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Failed to parse project file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0E] p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Create & Saved Projects List */}
        <div className="lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#262B35]">
            <div>
              <h1 className="text-xl font-semibold text-white">My Projects</h1>
              <p className="text-xs text-[#94A3B8] mt-1">
                All circuits, test logs, and uploaded PCB annotations are saved locally in your browser. Export JSON bundles, SVG diagrams, or CSV Bills of Materials anytime.
              </p>
            </div>
            <label className="flex items-center gap-1.5 px-3 py-2 border border-[#384152] hover:border-[#FACC15] text-xs text-[#E2E8F0] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5 text-[#FACC15]" />
              Import Project (.json)
              <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>

          {expiredGrants.length > 0 && (
            <div className="p-3.5 border border-emerald-500/40 bg-emerald-950/15 flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[#CBD5E1] leading-relaxed">
                <strong className="text-white">Your files are always yours:</strong> Although a previous paid plan expired, all saved circuits, lab notes, uploaded photos, and <span className="font-mono text-white">.elab.json</span> backups remain 100% accessible.
              </div>
            </div>
          )}

          {importError && (
            <div className="p-3 border border-rose-500/50 bg-rose-950/20 text-xs text-rose-300">
              {importError}
            </div>
          )}

          {/* Create New Project Form */}
          <form
            onSubmit={handleCreate}
            className="p-4 bg-[#121419] border border-[#262B35] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New project name…"
              className="sm:col-span-2 px-3 py-2 bg-[#0B0C0E] border border-[#2C3340] text-white placeholder-[#64748B]"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="px-2.5 py-2 bg-[#0B0C0E] border border-[#2C3340] text-[#CBD5E1]"
            >
              <option>DC Experiments</option>
              <option>Power Supplies</option>
              <option>Hardware Repair</option>
              <option>Learning Exercises</option>
            </select>
            <button
              type="submit"
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Create
            </button>
          </form>

          {/* Saved Projects List */}
          <div className="space-y-2.5">
            {projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  className={`p-4 border transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#FACC15] bg-[#171B24]'
                      : 'border-[#262B35] bg-[#121419] hover:border-[#3A4356]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-white text-sm">{proj.name}</span>
                        {isActive && (
                          <span className="font-mono text-[11px] text-[#FACC15]">· Active</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-1 font-mono">
                        {proj.category} · {proj.components.length} components · {proj.wires.length}{' '}
                        wires · {proj.uploadedPhotos.length} board photos · {proj.testHistory.length}{' '}
                        test runs
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        Last saved: {proj.updatedAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenInBuilder(proj.id);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-[#FACC15] text-[#0B0C0E] font-semibold cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Open
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateProject(proj.id);
                        }}
                        className="p-1.5 border border-[#2E3545] text-[#CBD5E1] hover:border-[#FACC15] cursor-pointer"
                        title="Duplicate project"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {projects.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteProject(proj.id);
                          }}
                          className="p-1.5 border border-[#2E3545] text-[#CBD5E1] hover:text-rose-400 hover:border-rose-500 cursor-pointer"
                          title="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Active Project Exports & Engineering Notes */}
        {activeProject && (
          <div className="bg-[#121419] border border-[#262B35] p-4 space-y-4 text-xs h-fit">
            <div>
              <div className="text-[11px] font-mono text-[#FACC15]">Active Project Exports</div>
              <h2 className="text-sm font-semibold text-white mt-0.5">{activeProject.name}</h2>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => handleExportJson(activeProject)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 border border-[#2E3545] hover:border-[#FACC15] text-[#E2E8F0] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-[#FACC15]" />
                  Export Project File (.elab.json)
                </span>
                <span className="font-mono text-[10px] text-emerald-400">FREE</span>
              </button>
              <button
                onClick={() =>
                  canProExport
                    ? handleExportBomCsv(activeProject)
                    : setExportPreviewKind((cur) => (cur === 'csv' ? null : 'csv'))
                }
                className="w-full flex items-center justify-between gap-2 px-3 py-2 border border-[#2E3545] hover:border-[#FACC15] text-[#E2E8F0] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#FACC15]" />
                  Export Bill of Materials (.csv)
                </span>
                {!canProExport && (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                    <Lock className="w-3 h-3" /> Pro
                  </span>
                )}
              </button>
              <button
                onClick={() =>
                  canProExport
                    ? handleExportSvg(activeProject)
                    : setExportPreviewKind((cur) => (cur === 'svg' ? null : 'svg'))
                }
                className="w-full flex items-center justify-between gap-2 px-3 py-2 border border-[#2E3545] hover:border-[#FACC15] text-[#E2E8F0] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileImage className="w-3.5 h-3.5 text-[#FACC15]" />
                  Export Circuit Diagram (.svg)
                </span>
                {!canProExport && (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                    <Lock className="w-3 h-3" /> Pro
                  </span>
                )}
              </button>
            </div>

            {!canProExport && exportPreviewKind && (
              <div className="space-y-2.5 pt-2 border-t border-[#262B35]">
                <div className="p-2.5 bg-[#0B0C0E] border border-[#232833] font-mono text-[10px] text-[#94A3B8] space-y-1">
                  <div className="text-[#FACC15]">
                    {exportPreviewKind === 'csv'
                      ? 'CSV BOM Export Preview'
                      : 'SVG Vector Export Preview'}
                  </div>
                  {exportPreviewKind === 'csv' ? (
                    <div className="overflow-x-auto whitespace-pre">
                      {`Qty,Designators,Component,Part Number,Supplier\n${
                        activeProject.components.length > 0
                          ? activeProject.components
                              .slice(0, 3)
                              .map((c) => `1,${c.designator},${c.typeId},Auto-matched,DigiKey`)
                              .join('\n')
                          : '1,R1,Resistor 1kΩ,CFR-25JB-1K,DigiKey'
                      }`}
                    </div>
                  ) : (
                    <div>
                      Vector SVG ({activeProject.components.length} components, {activeProject.wires.length} wires) ready for documentation and print.
                    </div>
                  )}
                </div>
                <FeatureGateBanner
                  resolution={proExportAccess}
                  onOpenMarketplace={onOpenMarketplace}
                  compact
                />
              </div>
            )}

            <div className="pt-3 border-t border-[#262B35] space-y-1.5">
              <label className="text-[#94A3B8] font-medium block">Diagnostic &amp; Lab Notes</label>
              <textarea
                rows={5}
                value={activeProject.notes}
                onChange={(e) => onUpdateActiveNotes(e.target.value)}
                placeholder="Record measurements, voltage rail notes, or repair findings…"
                className="w-full p-2.5 bg-[#0B0C0E] border border-[#2C3340] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
              />
            </div>

            <div className="pt-3 border-t border-[#262B35] space-y-1.5">
              <div className="text-[#94A3B8] font-medium">
                Recent Test Reports ({activeProject.testHistory.length})
              </div>
              {activeProject.testHistory.length === 0 ? (
                <div className="text-[#64748B]">No simulation runs saved for this project yet.</div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activeProject.testHistory.slice(0, 6).map((h) => (
                    <div key={h.id} className="p-2 bg-[#0D1016] border border-[#222731] text-[11px]">
                      <div className="font-mono text-[#FACC15]">{h.timestamp}</div>
                      <div className="text-[#CBD5E1] mt-0.5">{h.summary}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

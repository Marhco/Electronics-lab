/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MessageSquare, Menu, X } from 'lucide-react';
import {
  AppSettings,
  AppTab,
  ComponentDefinition,
  ElectronicsProject,
  LearningChallenge,
  ModuleId,
  PhotoInventoryItem,
  PlacedComponent,
  TestHistoryEntry,
  UploadedBoardPhoto,
  WireConnection,
} from './types/electronics';
import { EntitlementProvider } from './entitlements/EntitlementContext';
import { CircuitBuilder } from './components/CircuitBuilder';
import { MechanicalLab } from './components/MechanicalLab';
import { MotherboardExplorer } from './components/MotherboardExplorer';
import { RepairLaboratory } from './components/RepairLaboratory';
import { ComponentEncyclopedia } from './components/ComponentEncyclopedia';
import { LearningCentre } from './components/LearningCentre';
import { ProjectsManager } from './components/ProjectsManager';
import { AddOnMarketplace } from './components/AddOnMarketplace';
import { SettingsView } from './components/SettingsView';
import { ComponentDetailModal } from './components/ComponentDetailModal';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';

const STORAGE_PROJECTS_KEY = 'electronics_lab_projects_v3';
const STORAGE_ACTIVE_KEY = 'electronics_lab_active_project_v3';
const STORAGE_SETTINGS_KEY = 'electronics_lab_settings_v1';
const STORAGE_PHOTO_INVENTORY_KEY = 'electronics_lab_photo_inventory_v3';
const STORAGE_TUTORIAL_KEY = 'electronics_lab_tutorial_v3';

const DEFAULT_SETTINGS: AppSettings = {
  gridVisible: true,
  snapToGrid: true,
  gridSize: 20,
  defaultViewMode: 'realistic',
  preferredSupplierRegion: 'CA',
  showHoverHintsOnTouch: true,
};

function createFreshProject(): ElectronicsProject {
  return {
    id: `proj_fresh_${Date.now()}`,
    name: 'My First Circuit',
    category: 'DC Experiments',
    description: 'Clean workbench ready for your first experiment.',
    updatedAt: new Date().toLocaleString(),
    components: [],
    wires: [],
    testHistory: [],
    uploadedPhotos: [],
    notes: '',
  };
}

function loadSavedProjects(): ElectronicsProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to blank fresh project
  }
  return [createFreshProject()];
}

function loadSavedPhotoInventory(): PhotoInventoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_PHOTO_INVENTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (x) => x && typeof x.id === 'string' && typeof x.photoDataUrl === 'string'
        );
      }
    }
  } catch {
    // Default to completely empty photo inventory
  }
  return [];
}

function loadInitialTutorialStep(): number | null {
  try {
    const status = localStorage.getItem(STORAGE_TUTORIAL_KEY);
    if (status === 'done') return null;
  } catch {
    // Show tutorial on fresh start
  }
  return 0;
}

function loadSavedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // default
  }
  return DEFAULT_SETTINGS;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'circuit-builder', label: 'Circuit Builder' },
  { id: 'mechanical-lab', label: 'Mechanical Lab' },
  { id: 'motherboard-explorer', label: 'Motherboards' },
  { id: 'repair-lab', label: 'Repair Lab' },
  { id: 'encyclopedia', label: 'Encyclopedia' },
  { id: 'learning-centre', label: 'Learning' },
  { id: 'projects', label: 'My Projects' },
  { id: 'marketplace', label: 'Add-Ons' },
  { id: 'settings', label: 'Settings' },
];

function ElectronicsLabShell() {
  const [activeTab, setActiveTab] = useState<AppTab>('circuit-builder');
  const [marketplaceHighlight, setMarketplaceHighlight] = useState<ModuleId | null>(null);
  const [builderFocusTab, setBuilderFocusTab] = useState<'report' | 'oscilloscope' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [projects, setProjects] = useState<ElectronicsProject[]>(loadSavedProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return projects[0]?.id ?? 'proj_fresh';
  });
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [photoInventory, setPhotoInventory] = useState<PhotoInventoryItem[]>(loadSavedPhotoInventory);
  const [tutorialStep, setTutorialStep] = useState<number | null>(loadInitialTutorialStep);

  // Undo / Redo Stacks for Active Project Circuit
  const [undoStack, setUndoStack] = useState<
    { components: PlacedComponent[]; wires: WireConnection[] }[]
  >([]);
  const [redoStack, setRedoStack] = useState<
    { components: PlacedComponent[]; wires: WireConnection[] }[]
  >([]);

  // Global Technical Modal, Challenge & AI Assistant State
  const [detailModal, setDetailModal] = useState<{
    def: ComponentDefinition;
    tab: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing';
  } | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<LearningChallenge | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiQueuedPrompt, setAiQueuedPrompt] = useState<string | null>(null);
  const [selectedContextDef, setSelectedContextDef] = useState<ComponentDefinition | null>(null);
  const [inConstructionMode, setInConstructionMode] = useState(true);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  // Check server AI integration status on mount
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setAiConfigured(Boolean(d.aiConfigured)))
      .catch(() => setAiConfigured(false));
  }, []);

  // Persist projects & settings automatically to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
      localStorage.setItem(STORAGE_ACTIVE_KEY, activeProject.id);
    } catch {
      // Handle storage quota gracefully if large board photos are uploaded
    }
  }, [projects, activeProject.id]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PHOTO_INVENTORY_KEY, JSON.stringify(photoInventory));
    } catch {
      // Handle localStorage quota gracefully if many photos are stored
    }
  }, [photoInventory]);

  const handleAddPhotoInventoryItem = useCallback((item: PhotoInventoryItem) => {
    setPhotoInventory((prev) => [item, ...prev]);
  }, []);

  const handleUpdatePhotoInventoryItem = useCallback(
    (id: string, patch: Partial<PhotoInventoryItem>) => {
      setPhotoInventory((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleRemovePhotoInventoryItem = useCallback((id: string) => {
    setPhotoInventory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearPhotoInventory = useCallback(() => {
    setPhotoInventory([]);
  }, []);

  const handleStartTutorial = useCallback(() => {
    setTutorialStep(0);
    setActiveTab('circuit-builder');
    try {
      localStorage.removeItem(STORAGE_TUTORIAL_KEY);
    } catch {
      // ignore
    }
  }, []);

  const handleDismissTutorial = useCallback(() => {
    setTutorialStep(null);
    try {
      localStorage.setItem(STORAGE_TUTORIAL_KEY, 'done');
    } catch {
      // ignore
    }
  }, []);

  const handleResetFreshStart = useCallback(() => {
    const fresh = createFreshProject();
    setProjects([fresh]);
    setActiveProjectId(fresh.id);
    setPhotoInventory([]);
    setUndoStack([]);
    setRedoStack([]);
    setActiveChallenge(null);
    setTutorialStep(0);
    setActiveTab('circuit-builder');
    try {
      localStorage.removeItem(STORAGE_TUTORIAL_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Update active project's circuit with optional undo snapshot
  const updateActiveCircuit = useCallback(
    (
      nextComps: PlacedComponent[],
      nextWires: WireConnection[],
      recordHistory = true
    ) => {
      if (recordHistory) {
        setUndoStack((prev) => [
          ...prev.slice(-24),
          { components: activeProject.components, wires: activeProject.wires },
        ]);
        setRedoStack([]);
      }
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                components: nextComps,
                wires: nextWires,
                updatedAt: new Date().toLocaleString(),
              }
            : p
        )
      );
    },
    [activeProject]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [
      ...r,
      { components: activeProject.components, wires: activeProject.wires },
    ]);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              components: prevSnapshot.components,
              wires: prevSnapshot.wires,
              updatedAt: new Date().toLocaleString(),
            }
          : p
      )
    );
  }, [undoStack, activeProject]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [
      ...s,
      { components: activeProject.components, wires: activeProject.wires },
    ]);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              components: nextSnapshot.components,
              wires: nextSnapshot.wires,
              updatedAt: new Date().toLocaleString(),
            }
          : p
      )
    );
  }, [redoStack, activeProject]);

  const handleRecordTestHistory = useCallback(
    (entry: TestHistoryEntry) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                testHistory: [entry, ...p.testHistory].slice(0, 30),
                updatedAt: new Date().toLocaleString(),
              }
            : p
        )
      );
    },
    [activeProject.id]
  );

  const setActiveUploadedPhotos: React.Dispatch<
    React.SetStateAction<UploadedBoardPhoto[]>
  > = useCallback(
    (updater) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          const nextPhotos =
            typeof updater === 'function' ? updater(p.uploadedPhotos) : updater;
          return {
            ...p,
            uploadedPhotos: nextPhotos,
            updatedAt: new Date().toLocaleString(),
          };
        })
      );
    },
    [activeProject.id]
  );

  const handleStartChallenge = (challenge: LearningChallenge) => {
    setActiveChallenge(challenge);
    if (challenge.starterComponents) {
      updateActiveCircuit(
        challenge.starterComponents.map((c) => ({ ...c, props: { ...c.props } })),
        challenge.starterWires ? [...challenge.starterWires] : [],
        true
      );
    }
    setActiveTab('circuit-builder');
  };

  const handleAskAi = (prompt: string) => {
    setAiQueuedPrompt(prompt);
    setAiOpen(true);
  };

  const handleOpenMarketplace = useCallback((highlightModule?: ModuleId) => {
    setMarketplaceHighlight(highlightModule ?? null);
    setActiveTab('marketplace');
  }, []);

  const handleAppendSpecToActiveProjectNotes = useCallback(
    (specBlock: string) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          const nextNotes = p.notes.trim()
            ? `${p.notes.trim()}\n\n${specBlock}`
            : specBlock;
          return {
            ...p,
            notes: nextNotes,
            updatedAt: new Date().toLocaleString(),
          };
        })
      );
    },
    [activeProject.id]
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#0B0C0E] text-[#E6E8EC]">
      {/* TOP NAVIGATION BAR */}
      <header className="h-12 shrink-0 px-4 bg-[#111318] border-b border-[#262B35] flex items-center justify-between gap-6">
        {/* Zone 1: Single-line brand title */}
        <button
          onClick={() => setActiveTab('circuit-builder')}
          className="text-base font-bold tracking-tight text-white hover:text-[#FACC15] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Electronics Lab
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-3.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#FACC15] text-[#FACC15]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Right Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setAiOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              aiOpen
                ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                : 'border-[#323948] text-[#E2E8F0] hover:border-[#FACC15] hover:text-[#FACC15]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            AI Assistant
          </button>

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile/Tablet Nav Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#14171D] border-b border-[#262B35] px-4 py-2 flex flex-wrap gap-2">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                  : 'text-[#CBD5E1] hover:bg-[#1E222B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* MAIN ACTIVE WORKSPACE VIEW */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeTab === 'circuit-builder' && (
          <CircuitBuilder
            components={activeProject.components}
            wires={activeProject.wires}
            setCircuit={updateActiveCircuit}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            settings={settings}
            setSettings={setSettings}
            testHistory={activeProject.testHistory}
            onRecordTestHistory={handleRecordTestHistory}
            activeChallenge={activeChallenge}
            onClearChallenge={() => setActiveChallenge(null)}
            onInspectComponentDetail={(def, tab = 'overview') =>
              setDetailModal({ def, tab })
            }
            onSelectComponentContext={setSelectedContextDef}
            onConstructionModeChange={setInConstructionMode}
            onAskAi={handleAskAi}
            photoInventory={photoInventory}
            onAddPhotoInventoryItem={handleAddPhotoInventoryItem}
            onUpdatePhotoInventoryItem={handleUpdatePhotoInventoryItem}
            onRemovePhotoInventoryItem={handleRemovePhotoInventoryItem}
            onClearPhotoInventory={handleClearPhotoInventory}
            tutorialStep={tutorialStep}
            onSetTutorialStep={setTutorialStep}
            onStartTutorial={handleStartTutorial}
            onDismissTutorial={handleDismissTutorial}
            onOpenMarketplace={handleOpenMarketplace}
            requestedBottomTab={builderFocusTab}
            onConsumeRequestedBottomTab={() => setBuilderFocusTab(null)}
          />
        )}

        {activeTab === 'mechanical-lab' && (
          <MechanicalLab
            activeProjectName={activeProject.name}
            onAppendSpecToProjectNotes={handleAppendSpecToActiveProjectNotes}
            onOpenMarketplace={handleOpenMarketplace}
          />
        )}

        {activeTab === 'motherboard-explorer' && (
          <MotherboardExplorer
            uploadedPhotos={activeProject.uploadedPhotos}
            setUploadedPhotos={setActiveUploadedPhotos}
            onInspectComponentDetail={(def, tab = 'overview') =>
              setDetailModal({ def, tab })
            }
            onAskAi={handleAskAi}
            onOpenMarketplace={handleOpenMarketplace}
          />
        )}

        {activeTab === 'repair-lab' && (
          <RepairLaboratory
            onInspectComponentDetail={(def, tab = 'overview') =>
              setDetailModal({ def, tab })
            }
            onAskAi={handleAskAi}
            onOpenMarketplace={handleOpenMarketplace}
          />
        )}

        {activeTab === 'encyclopedia' && (
          <ComponentEncyclopedia
            onInspectComponentDetail={(def, tab = 'overview') =>
              setDetailModal({ def, tab })
            }
          />
        )}

        {activeTab === 'learning-centre' && (
          <LearningCentre
            onStartChallenge={handleStartChallenge}
            onGoToRepairLab={() => setActiveTab('repair-lab')}
            onOpenMarketplace={handleOpenMarketplace}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsManager
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={(id) => {
              setActiveProjectId(id);
              setUndoStack([]);
              setRedoStack([]);
            }}
            onCreateProject={(name, category, description) => {
              const newProj: ElectronicsProject = {
                id: `proj_${Date.now()}`,
                name,
                category,
                description,
                updatedAt: new Date().toLocaleString(),
                components: [],
                wires: [],
                testHistory: [],
                uploadedPhotos: [],
                notes: '',
              };
              setProjects((prev) => [newProj, ...prev]);
              setActiveProjectId(newProj.id);
              setUndoStack([]);
              setRedoStack([]);
              setActiveTab('circuit-builder');
            }}
            onDuplicateProject={(id) => {
              const src = projects.find((p) => p.id === id);
              if (!src) return;
              const copy: ElectronicsProject = {
                ...src,
                id: `proj_${Date.now()}`,
                name: `${src.name} (Copy)`,
                updatedAt: new Date().toLocaleString(),
                components: src.components.map((c) => ({ ...c, props: { ...c.props } })),
                wires: src.wires.map((w) => ({ ...w, waypoints: [...w.waypoints] })),
              };
              setProjects((prev) => [copy, ...prev]);
              setActiveProjectId(copy.id);
            }}
            onDeleteProject={(id) => {
              if (projects.length <= 1) return;
              const next = projects.filter((p) => p.id !== id);
              setProjects(next);
              if (activeProjectId === id) {
                setActiveProjectId(next[0].id);
              }
            }}
            onImportProject={(proj) => {
              setProjects((prev) => [proj, ...prev]);
              setActiveProjectId(proj.id);
              setUndoStack([]);
              setRedoStack([]);
            }}
            onUpdateActiveNotes={(notes) => {
              setProjects((prev) =>
                prev.map((p) =>
                  p.id === activeProject.id
                    ? { ...p, notes, updatedAt: new Date().toLocaleString() }
                    : p
                )
              );
            }}
            onOpenInBuilder={(id) => {
              setActiveProjectId(id);
              setUndoStack([]);
              setRedoStack([]);
              setActiveTab('circuit-builder');
            }}
            onOpenMarketplace={handleOpenMarketplace}
          />
        )}

        {activeTab === 'marketplace' && (
          <AddOnMarketplace
            region={settings.preferredSupplierRegion}
            highlightModule={marketplaceHighlight}
            onPreviewModule={(tab, moduleId) => {
              if (moduleId === 'engineering_pro' && tab === 'circuit-builder') {
                setBuilderFocusTab('oscilloscope');
              }
              setActiveTab(tab);
            }}
            onOpenSettingsTester={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            setSettings={setSettings}
            aiConfigured={aiConfigured}
            onReplayTutorial={handleStartTutorial}
            onResetFreshStart={handleResetFreshStart}
            onOpenMarketplace={handleOpenMarketplace}
          />
        )}
      </main>

      {/* Global Expanded Component Technical Reference Modal */}
      {detailModal && (
        <ComponentDetailModal
          component={detailModal.def}
          initialTab={detailModal.tab}
          supplierRegion={settings.preferredSupplierRegion}
          onClose={() => setDetailModal(null)}
        />
      )}

      {/* Contextual AI Electronics Assistant Drawer */}
      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        selectedComponent={selectedContextDef}
        constructionMode={inConstructionMode}
        activeTab={activeTab}
        queuedPrompt={aiQueuedPrompt}
        onClearQueuedPrompt={() => setAiQueuedPrompt(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <EntitlementProvider>
      <ElectronicsLabShell />
    </EntitlementProvider>
  );
}

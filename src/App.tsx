import React, { useState, useEffect } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { AISettingsPanel } from './components/AISettingsPanel';
import { RunsDashboard } from './components/RunsDashboard';
import { NavigationHeader, TabId } from './components/NavigationHeader';
import { HomeUploadPage } from './components/HomeUploadPage';
import { UnderstandingPage } from './components/UnderstandingPage';
import { AISettingsResponse, AppState } from './types';
import { createRun, getAISettings, getRunStatus, updateAISettings } from './services/apiClient';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [appState, setAppState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [aiSettings, setAISettings] = useState<AISettingsResponse | null>(null);
  const [switchingProvider, setSwitchingProvider] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(() => {
    const stored = window.localStorage.getItem('qet-ui-zoom');
    const parsed = stored ? Number(stored) : 100;
    return Number.isFinite(parsed) && parsed >= 50 && parsed <= 160 ? parsed : 100;
  });

  useEffect(() => {
    initRun();
    void loadAISettings();
  }, []);

  useEffect(() => {
    window.localStorage.setItem('qet-ui-zoom', String(zoomLevel));
  }, [zoomLevel]);

  useEffect(() => {
    if (!appState?.run_id) return;

    // Poll status periodically when active
    const activeStates = ['uploading', 'processing_zip', 'indexing', 'ai_understanding_running'];
    if (activeStates.includes(appState.status)) {
      const timer = setInterval(() => {
        refreshStatus(appState.run_id);
      }, 2500);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [appState?.run_id, appState?.status]);

  const initRun = async () => {
    setLoading(true);
    try {
      const res = await createRun('CFA Digital Journey');
      setAppState(res.state);
    } catch (err) {
      console.error('Run init failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const refreshStatus = async (runId?: string) => {
    const targetId = runId || appState?.run_id;
    if (!targetId) return;
    try {
      const res = await getRunStatus(targetId);
      setAppState((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          status: res.state,
          progress: res.progress,
          last_error: res.error,
          intake_manifest: res.intake_manifest || prev.intake_manifest,
          stage_timestamps: res.stage_timestamps || prev.stage_timestamps,
        };
      });
    } catch (err) {
      console.error('Failed to poll status:', err);
    }
  };

  const loadAISettings = async () => {
    try {
      const settings = await getAISettings();
      setAISettings(settings);
    } catch (err) {
      console.error('Failed to load AI settings:', err);
    }
  };

  const switchProvider = async (provider: 'gemini' | 'gpt') => {
    if (switchingProvider || aiSettings?.active_provider === provider) return;
    setSwitchingProvider(true);
    try {
      const settings = await updateAISettings({ active_provider: provider, provider_keys: {} });
      setAISettings(settings);
    } catch (err) {
      console.error('Failed to switch provider:', err);
    } finally {
      setSwitchingProvider(false);
    }
  };

  const openExistingRun = async (runId: string) => {
    await refreshStatus(runId);
    setActiveTab('home');
  };

  const isIntakeReady = Boolean(
    appState?.intake_manifest && 
    (appState.intake_manifest.total_files > 0 || (appState.intake_manifest.doc_files && appState.intake_manifest.doc_files.length > 0))
  );

  const adjustZoom = (delta: number) => {
    setZoomLevel((prev) => Math.max(50, Math.min(160, prev + delta)));
  };

  const scrollToUnderstanding = () => {
    document.getElementById('understanding-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-cyan-500 selection:text-white"
      style={{ zoom: `${zoomLevel}%` }}
    >
      
      <div className="flex min-h-screen">
        <NavigationHeader
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/85 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                {appState?.run_id && (
                  <div className="flex items-center space-x-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
                    <span className="text-xs text-slate-400 font-medium">Active Run:</span>
                    <code className="text-xs font-mono font-semibold text-cyan-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                      {appState?.run_id}
                    </code>
                    <button onClick={initRun} className="text-xs font-medium text-slate-400 underline transition-colors hover:text-cyan-400">New Run</button>
                  </div>
                )}

                <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
                  <button
                    onClick={() => switchProvider('gemini')}
                    disabled={switchingProvider}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${aiSettings?.active_provider === 'gemini' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-600/40' : 'text-slate-400 hover:text-slate-100'}`}
                  >
                    Gemini
                  </button>
                  <button
                    onClick={() => switchProvider('gpt')}
                    disabled={switchingProvider}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${aiSettings?.active_provider === 'gpt' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-600/40' : 'text-slate-400 hover:text-slate-100'}`}
                  >
                    OpenAI
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
                <button onClick={() => adjustZoom(-10)} title="Zoom out" className="rounded-lg px-2 py-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-cyan-300"><ZoomOut className="h-4 w-4" /></button>
                <button onClick={() => setZoomLevel(100)} title="Reset zoom" className="rounded-lg px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-slate-800">{zoomLevel}%</button>
                <button onClick={() => adjustZoom(10)} title="Zoom in" className="rounded-lg px-2 py-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-cyan-300"><ZoomIn className="h-4 w-4" /></button>
              </div>
            </div>
          </div>

          <main className="max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-400">Initializing QET Agent Workspace...</p>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <div className="space-y-8">
                <HomeUploadPage
                  appState={appState}
                  onRefreshStatus={() => refreshStatus()}
                  onProceedToUnderstanding={scrollToUnderstanding}
                  onCreateNewRun={initRun}
                />

                {isIntakeReady && (
                  <section id="understanding-panel">
                    <UnderstandingPage
                      appState={appState}
                      onRefreshStatus={() => refreshStatus()}
                    />
                  </section>
                )}
              </div>
            )}

            {activeTab === 'runs' && (
              <RunsDashboard
                activeRunId={appState?.run_id}
                onOpenRun={(runId) => void openExistingRun(runId)}
              />
            )}

            {activeTab === 'tools' && (
              <AISettingsPanel onSaved={setAISettings} />
            )}
          </>
        )}
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-600">
        <p>QET AI Execution Engine &bull; React-First Spec-Kit Delivery &bull; Antigravity Platform</p>
      </footer>
    </div>
  );
};

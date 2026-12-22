import { useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  ClipboardCheck,
  Database,
  Menu,
  RefreshCw,
  ShieldCheck,
  Wrench,
  WifiOff,
  X,
} from 'lucide-react';
import { AppRoute } from './types/domain';
import { useLocalArchive } from './hooks/useLocalArchive';
import { useIdtfUpdates } from './hooks/useIdtfUpdates';
import { ErrorBoundary } from './components/ErrorBoundary';
import { VerifyCertificateView } from './components/VerifyCertificateView';
import { ArchiveView } from './components/ArchiveView';
import { IdtfUpdatesView } from './components/IdtfUpdatesView';
import { TechniquesView } from './components/TechniquesView';
import { CatalogView } from './components/CatalogView';
import { AllergensView } from './components/AllergensView';

const NAV_ITEMS: {
  id: AppRoute;
  label: string;
  shortLabel: string;
  icon: typeof ClipboardCheck;
}[] = [
  {
    id: 'verify',
    label: 'Vérifier un bon',
    shortLabel: 'Vérifier',
    icon: ClipboardCheck,
  },
  {
    id: 'archive',
    label: 'Archive locale',
    shortLabel: 'Archive',
    icon: Archive,
  },
  {
    id: 'idtf_updates',
    label: 'Veille ICRT / IDTF',
    shortLabel: 'IDTF',
    icon: RefreshCw,
  },
  {
    id: 'techniques',
    label: 'Techniques & EFTCO',
    shortLabel: 'Techniques',
    icon: Wrench,
  },
  {
    id: 'catalog',
    label: 'Base LR / IDTF',
    shortLabel: 'Base LR',
    icon: Database,
  },
  {
    id: 'allergens',
    label: 'Allergènes & PDF',
    shortLabel: 'Allergènes',
    icon: BookOpen,
  },
];

export default function App() {
  const [route, setRoute] = useState<AppRoute>('verify');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const archive = useLocalArchive();
  const idtf = useIdtfUpdates();

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 print:hidden">
          <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0F5C4D] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-base tracking-tight text-slate-900 leading-tight">
                VracConform
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Contrôle lavage · Mode BYOD
              </p>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              const showIdtfBadge =
                item.id === 'idtf_updates' && idtf.unseenCount > 0;
              const showArchiveCount =
                item.id === 'archive' && archive.records.length > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#0F5C4D]/10 text-[#0F5C4D] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {showIdtfBadge && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 tabular-nums shrink-0">
                      {idtf.unseenCount}
                    </span>
                  )}
                  {showArchiveCount && (
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                      {archive.records.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Stockage local BYOD</p>
            <p>
              Données et photos de bons conservées uniquement dans ce navigateur.
            </p>
          </div>
        </aside>

        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0F5C4D] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-slate-900 leading-tight truncate">
                VracConform
              </p>
              <p className="text-[10px] text-slate-500 truncate">
                BYOD local · Sans connexion
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/40 print:hidden">
            <div className="bg-white w-72 max-w-[85vw] h-full shadow-xl flex flex-col">
              <div className="px-4 h-14 border-b border-slate-200 flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">Navigation</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-3 rounded-lg text-sm font-medium ${
                        active
                          ? 'bg-[#0F5C4D]/10 text-[#0F5C4D] font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" />
                        {item.label}
                      </span>
                      {item.id === 'idtf_updates' && idtf.unseenCount > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 tabular-nums">
                          {idtf.unseenCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1 lg:pl-64 pb-20 lg:pb-10 print:pl-0 print:pb-0">
          <div className="min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {!isOnline && (
              <div
                role="status"
                className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
              >
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  <strong>Mode hors connexion.</strong> Les contrôles et l’archive locale restent disponibles. La veille IDTF sera actualisée au retour de la connexion.
                </p>
              </div>
            )}
            {route === 'verify' && (
              <VerifyCertificateView
                customProducts={idtf.customAsProductEntries}
                onSaveRecord={archive.saveRecord}
                onSavedNavigate={() => navigate('archive')}
                onOpenIdtfUpdates={() => navigate('idtf_updates')}
              />
            )}
            {route === 'archive' && (
              <ArchiveView
                records={archive.records}
                onDelete={archive.deleteRecord}
                onClearAll={archive.clearAll}
                onSeedDemos={archive.seedDemoRecords}
                onExportJson={archive.exportBackupJson}
                onImportJson={archive.importBackupJson}
                onLoadCertificate={archive.loadCertificate}
                onGoVerify={() => navigate('verify')}
              />
            )}
            {route === 'idtf_updates' && (
              <IdtfUpdatesView
                newsletters={idtf.newsletters}
                fetchedAt={idtf.fetchedAt}
                sourceUrl={idtf.sourceUrl}
                lastCached={idtf.lastCached}
                loading={idtf.loading}
                error={idtf.error}
                canRefresh={idtf.canRefresh}
                unseenIds={idtf.unseenIds}
                onRefresh={() => void idtf.checkUpdates(true)}
                onMarkAllSeen={idtf.markAllSeen}
                customProducts={idtf.customProducts}
                onAddCustomProduct={idtf.addCustomProduct}
                onDeleteCustomProduct={idtf.deleteCustomProduct}
              />
            )}
            {route === 'techniques' && <TechniquesView />}
            {route === 'catalog' && (
              <CatalogView customProducts={idtf.customAsProductEntries} />
            )}
            {route === 'allergens' && <AllergensView />}
          </div>
        </main>

        {/* Mobile Bottom Bar (4 core BYOD actions) */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 h-16 safe-area-bottom print:hidden">
          {NAV_ITEMS.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold relative ${
                  active ? 'text-[#0F5C4D]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
                {item.id === 'idtf_updates' && idtf.unseenCount > 0 && (
                  <span className="absolute top-2 right-5 w-2 h-2 rounded-full bg-amber-600" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </ErrorBoundary>
  );
}

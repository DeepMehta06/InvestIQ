import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, FolderOpen, Loader2, MoreHorizontal, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import Notice from '@/components/common/Notice';
import Seal from '@/components/brand/Seal';
import Serial from '@/components/brand/Serial';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { activateSavedOptimization, useAnalysisList } from '@/hooks/useAnalyses';
import { apiService } from '@/services/apiService';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { serialFor } from '@/lib/guilloche';
import { OBJECTIVE_LABEL, pct, ratio, relativeDay, STRATEGY_LABEL } from '@/utils/format';
import type { AnalysisListing, HistoryItem, OptimizeRequest } from '@/types';

function keyFigure(a: AnalysisListing): string {
  if (a.kind === 'optimization' && a.summary.metrics?.sharpe_ratio !== undefined && a.summary.metrics.sharpe_ratio !== null) {
    return `Sharpe ${ratio(a.summary.metrics.sharpe_ratio)}`;
  }
  if (a.kind === 'backtest' && a.summary.sharpe) {
    const entries = Object.entries(a.summary.sharpe).filter(([, v]) => typeof v === 'number') as [string, number][];
    if (!entries.length) return '';
    const [best, v] = entries.sort(([, x], [, y]) => y - x)[0];
    return `Best out-of-sample Sharpe ${ratio(v)} (${STRATEGY_LABEL[best]})`;
  }
  return '';
}

function RenameDialog({ item, onDone, onClose }: { item: AnalysisListing; onDone: (a: AnalysisListing) => void; onClose: () => void }) {
  const [name, setName] = useState(item.name);
  const [notes, setNotes] = useState(item.notes);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              onDone(await apiService.updateAnalysis(item.id, { name: name.trim() || item.name, notes }));
              toast.success('Analysis updated');
              onClose();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Could not update.');
              setBusy(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Rename analysis</DialogTitle>
            <DialogDescription>Change the name or notes. The result itself never changes.</DialogDescription>
          </DialogHeader>
          <Field label="Name" htmlFor="rename-name">
            <Input id="rename-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="Notes" htmlFor="rename-notes">
            <textarea id="rename-notes" className="field resize-y" rows={3} value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ item, onDone, onClose }: { item: AnalysisListing; onDone: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this analysis?</DialogTitle>
          <DialogDescription>
            &ldquo;{item.name}&rdquo; and its stored result will be permanently deleted. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await apiService.deleteAnalysis(item.id);
                toast.success('Analysis deleted');
                onDone();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Could not delete.');
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            Delete permanently
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SavedList() {
  const { items, error, reload, setItems } = useAnalysisList();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<AnalysisListing | null>(null);
  const [deleting, setDeleting] = useState<AnalysisListing | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const open = async (item: AnalysisListing) => {
    if (item.kind === 'backtest') return navigate(`/app/reports/${item.id}`);
    setOpening(item.id);
    try {
      activateSavedOptimization(await apiService.getAnalysis(item.id));
      navigate('/app/optimize');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open.');
    } finally {
      setOpening(null);
    }
  };

  if (error) {
    return (
      <Notice tone="error" title="Saved analyses did not load" action={<Button variant="secondary" size="sm" onClick={() => void reload()}>Try again</Button>}>
        {error}
      </Notice>
    );
  }
  if (!items) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-20 w-full" />)}
      </div>
    );
  }
  if (!items.length) {
    return (
      <EmptyState title="Nothing saved yet" action={<Button asChild><Link to="/app/optimize">Run an optimization</Link></Button>}>
        Save a result from Optimize or Backtesting and it will appear here with its seal, ready to reopen or report.
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="plate divide-y divide-rule">
        {items.map((a) => (
          <li key={a.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 py-4 sm:flex sm:px-5">
            {a.summary.weights ? (
              <Seal weights={a.summary.weights} detail="mini" className="size-11 shrink-0" />
            ) : (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-rule text-engraving">
                <RotateCcw className="size-4" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => void open(a)} className="block max-w-full truncate text-left text-body font-medium text-ink hover:underline">
                {a.name}
              </button>
              <p className="truncate text-small text-ink-2">
                {a.kind === 'optimization' ? STRATEGY_LABEL[a.summary.method ?? 'historical'] : 'Walk-forward backtest'},{' '}
                {OBJECTIVE_LABEL[a.summary.objective ?? ''] ?? a.summary.objective}, {a.summary.assets.join(', ')}
              </p>
            </div>
            <div className="hidden min-w-[9rem] text-right md:block">
              <p className="font-mono text-small text-ink">{keyFigure(a)}</p>
              <Serial value={serialFor(a.id)} className="text-micro" />
            </div>
            <div className="col-span-2 flex items-center justify-between gap-2 sm:contents">
            <p className="shrink-0 text-small text-ink-2 sm:w-24 sm:text-right">{relativeDay(a.created_at)}</p>
            <div className="flex shrink-0 items-center gap-1">
              <Button variant="secondary" size="sm" onClick={() => void open(a)} disabled={opening === a.id}>
                {opening === a.id ? <Loader2 className="animate-spin" /> : <FolderOpen />}
                Open
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${a.name}`}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => navigate(`/app/reports/${a.id}`)}>
                    <FileText />
                    Open report
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setRenaming(a)}>
                    <Pencil />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setDeleting(a)} className="text-loss [&_svg]:text-loss">
                    <Trash2 />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            </div>
          </li>
        ))}
      </ul>
      {renaming && (
        <RenameDialog
          item={renaming}
          onClose={() => setRenaming(null)}
          onDone={(updated) => setItems((list) => list?.map((x) => (x.id === updated.id ? updated : x)) ?? null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          item={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setItems((list) => list?.filter((x) => x.id !== deleting.id) ?? null);
            if (usePortfolioStore.getState().activeAnalysisId === deleting.id) usePortfolioStore.getState().setActiveAnalysisId(null);
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}

function HistoryList() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    apiService
      .history(100)
      .then((h) => {
        setItems(h.items);
        setTotal(h.total);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load history.'));
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!items) return <div className="skeleton h-40 w-full" aria-busy="true" />;
  if (!items.length) {
    return (
      <EmptyState title="No runs recorded yet">
        Every optimization and backtest you run while signed in is logged here automatically, so an
        experiment is never lost even if you forget to save it.
      </EmptyState>
    );
  }
  return (
    <div className="plate overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-body">
          <caption className="px-5 pt-4 text-left text-small text-ink-2">
            Showing {items.length} of {total} recorded runs
          </caption>
          <thead>
            <tr className="border-b border-rule text-left text-small text-ink-2">
              <th scope="col" className="px-5 py-2 font-medium">When</th>
              <th scope="col" className="px-3 py-2 font-medium">Run</th>
              <th scope="col" className="px-3 py-2 font-medium">Assets</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Result</th>
              <th scope="col" className="px-5 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((h) => (
              <tr key={h.id} className="border-b border-rule/70 last:border-0">
                <td className="whitespace-nowrap px-5 py-2.5 text-ink-2">{relativeDay(h.created_at)}</td>
                <td className="px-3 py-2.5 text-ink">
                  {h.kind === 'optimization' ? STRATEGY_LABEL[h.summary.method ?? ''] : 'Backtest'}{' '}
                  <span className="text-ink-2">{OBJECTIVE_LABEL[h.summary.objective ?? '']?.toLowerCase()}</span>
                </td>
                <td className="max-w-[16rem] truncate px-3 py-2.5 font-serial text-small text-ink-2">{h.summary.assets.join(' ')}</td>
                <td className="px-3 py-2.5 text-right font-mono text-ink">
                  {h.summary.metrics?.sharpe_ratio !== undefined && h.summary.metrics.sharpe_ratio !== null
                    ? `${pct(h.summary.metrics.expected_return ?? 0, 1)} / Sharpe ${ratio(h.summary.metrics.sharpe_ratio)}`
                    : ''}
                </td>
                <td className="px-5 py-2.5 text-right">
                  {h.kind === 'optimization' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        usePortfolioStore.getState().applyRequest(h.request as unknown as OptimizeRequest);
                        navigate('/app/optimize');
                      }}
                    >
                      Load settings
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Saved analyses and the automatic run history. */
export default function Saved() {
  return (
    <>
      <PageHeader title="Saved analyses" lede="Portfolios and backtests you kept, and an automatic log of every run." />
      <Tabs defaultValue="saved">
        <TabsList aria-label="Saved or history">
          <TabsTrigger value="saved">Saved</TabsTrigger>
          <TabsTrigger value="history">Run history</TabsTrigger>
        </TabsList>
        <TabsContent value="saved">
          <SavedList />
        </TabsContent>
        <TabsContent value="history">
          <HistoryList />
        </TabsContent>
      </Tabs>
    </>
  );
}

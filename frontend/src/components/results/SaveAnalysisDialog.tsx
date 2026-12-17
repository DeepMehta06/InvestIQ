import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Field, Input } from '../ui/field';
import { apiService } from '@/services/apiService';
import type { AnalysisKind, AnalysisListing } from '@/types';

interface SaveAnalysisDialogProps {
  /** Optimization or backtest */
  kind: AnalysisKind;
  /** Name suggested in the field */
  defaultName: string;
  /** Exact request that produced the result */
  request: unknown;
  /** Full result payload */
  result: unknown;
  /** Called with the saved listing */
  onSaved?: (saved: AnalysisListing) => void;
  /** Disable when already saved */
  saved?: boolean;
}

/** Names and saves the current analysis to the user's account. */
export default function SaveAnalysisDialog({ kind, defaultName, request, result, onSaved, saved = false }: SaveAnalysisDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give the analysis a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const listing = await apiService.saveAnalysis({ kind, name: name.trim(), notes, request, result });
      toast.success('Analysis saved', { description: listing.name });
      onSaved?.(listing);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) {
          setName(defaultName);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" disabled={saved}>
          <Save />
          {saved ? 'Saved' : 'Save'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Save analysis</DialogTitle>
            <DialogDescription>
              The exact settings and full result are stored in your account, so the report can be
              reopened and reproduced later.
            </DialogDescription>
          </DialogHeader>
          <Field label="Name" htmlFor="analysis-name" error={error ?? undefined}>
            <Input id="analysis-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="Notes (optional)" htmlFor="analysis-notes" hint="What you were testing, for your future self.">
            <textarea
              id="analysis-notes"
              value={notes}
              maxLength={5000}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="field resize-y"
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              Save analysis
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

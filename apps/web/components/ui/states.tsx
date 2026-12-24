import { CircleAlert, LoaderCircle } from 'lucide-react';

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-slate-600">
      <LoaderCircle className="size-7 animate-spin" aria-hidden />
      <p className="text-sm">{label}</p>
      <p className="text-xs text-slate-500">The first request can take up to a minute while the server wakes up.</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-8 text-center">
      <CircleAlert className="size-7 text-red-700" aria-hidden />
      <p className="text-sm text-red-900">{message}</p>
      <button type="button" onClick={onRetry} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
        Try again
      </button>
    </div>
  );
}

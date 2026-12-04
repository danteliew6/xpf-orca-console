import { Alert, AlertDescription, AlertTitle, Empty, EmptyDescription, EmptyHeader, EmptyTitle, Skeleton } from '@databricks/appkit-ui/react';
import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';

// Standard loading / error / empty handling for a data block driven by
// useAnalyticsQuery. `isEmpty` decides whether to show the empty state.
export function QueryState({
  loading,
  error,
  isEmpty,
  emptyTitle = 'No data',
  emptyHint,
  skeletonHeight = 'h-64',
  children,
}: {
  loading: boolean;
  error: string | null;
  isEmpty: boolean;
  emptyTitle?: string;
  emptyHint?: string;
  skeletonHeight?: string;
  children: ReactNode;
}) {
  if (loading) return <Skeleton className={`${skeletonHeight} w-full`} />;
  if (error)
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Couldn't load this data</AlertTitle>
        <AlertDescription className="break-words">{error}</AlertDescription>
      </Alert>
    );
  if (isEmpty)
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          {emptyHint && <EmptyDescription>{emptyHint}</EmptyDescription>}
        </EmptyHeader>
      </Empty>
    );
  return <>{children}</>;
}

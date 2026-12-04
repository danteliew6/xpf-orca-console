import { Alert, AlertDescription, AlertTitle } from '@databricks/appkit-ui/react';
import { FunctionSquare } from 'lucide-react';

// Shown where a panel depends on a governed Unity Catalog table function. The
// app's OBO token uses the `sql:restricted-query` scope, which can read views
// but cannot EXECUTE routines, so these panels are disabled rather than backed
// by a second, possibly-divergent definition.
export function GovernedFnNote({ fn, what }: { fn: string; what: string }) {
  return (
    <Alert>
      <FunctionSquare className="h-4 w-4" />
      <AlertTitle>Needs the governed function</AlertTitle>
      <AlertDescription>
        The {what} is produced by the governed table function <code>{fn}</code>. Running it as the signed-in user needs
        the broader <code>sql</code> request scope (the current <code>sql:restricted-query</code> scope can read views
        but cannot execute routines). Ask a workspace admin to add the <code>sql</code> scope to this app to enable it —
        the console intentionally does not recompute the figure a different way.
      </AlertDescription>
    </Alert>
  );
}

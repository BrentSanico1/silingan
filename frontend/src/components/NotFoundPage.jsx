import { AuthShell } from '../ui.jsx';

/** Safe fallback for direct navigation to an unknown frontend route. */
export default function NotFoundPage() {
  return (
    <AuthShell title="Page not found" lede="The page you requested does not exist or may have moved.">
      <a className="btn btn-primary btn-block" href="/">Go to Silingan</a>
    </AuthShell>
  );
}

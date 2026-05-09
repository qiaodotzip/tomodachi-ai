import { AppShell } from "@/src/ui/AppShell";
import { ErrorBoundary } from "@/src/ui/ErrorBoundary";

export default function Home() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}

import Brand from "@/shared/ui/Brand";
import { Button } from "@/shared/ui/button";
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center bg-background px-4 text-foreground sm:px-8">
          <div className="mx-auto w-full max-w-xl">
            <Brand className="mb-10" />
            <h1 className="type-page">This page stopped working</h1>
            <p className="mt-3 text-muted-foreground">
              Work saved before this is safe. Reload to carry on, or go to the start page if it happens again.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => window.location.reload()}>Reload the page</Button>
              <Button asChild variant="outline"><a href="/">Go to HexaCV</a></Button>
            </div>
            {import.meta.env.DEV && (
              <pre className="mt-8 max-h-64 overflow-auto rounded-lg bg-muted p-4 text-xs">{this.state.error?.stack}</pre>
            )}
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B110E] text-[#F5F2EB] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#24322B] bg-[#121B16] rounded-xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#F5F2EB] mb-3">
              Algo salió mal
            </h1>
            <p className="text-sm text-[#A6B3AB] mb-6">
              Hubo un problema al cargar la pantalla. Puedes recargar para intentar nuevamente.
            </p>
            <button
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-lg bg-[#C99B3B] text-[#0B110E] text-sm font-semibold hover:bg-[#D7AC50] transition-colors cursor-pointer"
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

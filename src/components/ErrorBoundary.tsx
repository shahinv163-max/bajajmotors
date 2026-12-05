import {Component, type ErrorInfo, type ReactNode} from 'react';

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
    let msg = error.message || 'একটি অনপেক্ষিত সমস্যা হয়েছে।';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        msg = `${parsed.error} (${parsed.operationType || 'operation'} — ${parsed.path || ''})`;
      }
    } catch {
      // Keep raw error message
    }
    return {hasError: true, message: msg};
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w" style={{paddingTop: 48, maxWidth: 560}}>
          <div className="pn">
            <h2 style={{marginTop: 0}}>⚠️ সিস্টেম ত্রুটি</h2>
            <p className="br" style={{wordBreak: 'break-word'}}>
              {this.state.message}
            </p>
            <button
              className="btn"
              onClick={() => {
                this.setState({hasError: false, message: ''});
                window.location.reload();
              }}
            >
              পুনরায় লোড করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#faf5ea] text-[#1e1b18] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-[#fffdf7] border border-[#1e1b18]/15 rounded-3xl p-8 text-center">
            <h1 className="font-display text-2xl font-extrabold text-[#b81d18] mb-3">
              تعذر عرض الصفحة مؤقتاً
            </h1>
            <p className="text-sm text-[#5a524a] mb-6 leading-relaxed">
              حدث خلل أثناء تحميل البيانات. يمكنك إعادة تحميل الصفحة للمحاولة مرة أخرى.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] transition-colors cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

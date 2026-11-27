import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'خطای غیرمنتظره‌ای در برنامه رخ داد.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#0D101B] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#151A2C] border border-white/10 p-6 text-center space-y-4">
            <h1 className="text-xl font-bold text-amber-400">مشکلی پیش آمد</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              برنامه با یک خطای موقتی مواجه شد. بازی‌های ذخیره‌شده شما در حافظه محلی محفوظ هستند.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({hasError: false, message: ''});
                window.location.reload();
              }}
              className="w-full min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm transition-colors"
            >
              بارگذاری مجدد برنامه
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

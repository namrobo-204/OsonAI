import { Component, ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: ErrorBoundaryProps;
  declare state: ErrorBoundaryState;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Noma'lum xatolik yuz berdi.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("OsonAI render error:", error);
  }

  private handleReload = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cleanup failures
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            background: "#f7f8fa",
            color: "#171b24",
            fontFamily: "system-ui, -apple-system, sans-serif",
            textAlign: "center",
          }}
        >
          <div
            style={{
              maxWidth: "380px",
              width: "100%",
              background: "#ffffff",
              borderRadius: "24px",
              padding: "28px 24px",
              boxShadow: "0 12px 32px -12px rgba(15,23,42,0.12)",
            }}
          >
            <h1 style={{ fontSize: "19px", fontWeight: 700, margin: "0 0 8px" }}>
              OsonAI yuklanmadi
            </h1>
            <p style={{ fontSize: "14px", color: "#535d6e", margin: "0 0 18px", lineHeight: 1.5 }}>
              Brauzeringizda xotira yoki kesh bilan bog'liq muammo yuz berdi. Qayta yuklashni sinab ko'ring.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                width: "100%",
                padding: "11px 16px",
                borderRadius: "14px",
                border: "none",
                background: "#171b24",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

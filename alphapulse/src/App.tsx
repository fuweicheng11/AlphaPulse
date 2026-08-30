import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./router";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { useEffect } from "react";
import Lenis from "lenis";
import MouseHalo from "./pages/home/components/_atoms/MouseHalo";

function App() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t: number) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
    });
    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    return () => lenis.destroy();
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <BrowserRouter basename={__BASE_PATH__}>
        <div className="fixed inset-0 -z-10 bg-bg" />
        <div className="relative">
          <AppRoutes />
        </div>
        <MouseHalo />
      </BrowserRouter>
    </I18nextProvider>
  );
}

export default App;

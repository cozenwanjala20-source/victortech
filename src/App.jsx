import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import PaymentSuccess from './pages/PaymentSuccess.jsx';
import PaymentFailed from './pages/PaymentFailed.jsx';
import CalculatorApp from './pages/CalculatorApp.jsx';
import TodoApp from './pages/TodoApp.jsx';
import TetrisApp from './pages/TetrisApp.jsx';
import SecurityGate from './components/SecurityGate.jsx';
import { FloatingGiftButton, GiftMeBanner } from './components/GiftMe.jsx';

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function AppShell() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const isPaymentResult =
    pathname === '/payment-success' || pathname === '/payment-failed';

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/payment-success" element={<PaymentSuccess />} />
          <Route path="/payment-failed" element={<PaymentFailed />} />
          <Route path="/apps/calculator" element={<CalculatorApp />} />
          <Route path="/apps/todo" element={<TodoApp />} />
          <Route path="/apps/tetris" element={<TetrisApp />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {/* Show Gift Me banner above footer on every sub-page (Home already includes full Support section) */}
      {!isHome && !isPaymentResult && <GiftMeBanner />}
      <Footer />
      {/* Persistent floating Gift Me button visible across every page */}
      <FloatingGiftButton />
    </div>
  );
}

export default function App() {
  return (
    <SecurityGate>
      <BrowserRouter>
        <ScrollManager />
        <AppShell />
      </BrowserRouter>
    </SecurityGate>
  );
}

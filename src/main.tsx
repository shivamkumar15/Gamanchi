import {Suspense, lazy, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {CartDrawer, CartProvider} from './Cart.tsx';
import {AboutPage, ContactPage, ShopPage, SoapDetailPage, currentRoute} from './pages.tsx';
import './index.css';

// Admin and checkout are large and rarely the first page someone opens.
const AdminPage = lazy(() => import('./AdminPage.tsx').then((m) => ({default: m.AdminPage})));
const CheckoutPage = lazy(() =>
  import('./components/CheckoutPage.tsx').then((m) => ({default: m.CheckoutPage})),
);

function resolveRoute(): string {
  if (new URLSearchParams(window.location.search).has('cf_order_id')) {
    return 'checkout';
  }
  return currentRoute();
}

function RoutedApp() {
  const [route, setRoute] = useState(resolveRoute);

  useEffect(() => {
    const onChange = () => setRoute(resolveRoute());
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);

  useEffect(() => {
    document.title =
      route.startsWith('soap/')
        ? "Soap Details — Gamanchi's"
        : route === 'about'
          ? "About Us — Gamanchi's"
          : route === 'contact'
            ? "Contact Us — Gamanchi's"
            : route === 'shop'
              ? "Shop — Gamanchi's"
              : route === 'checkout'
                ? "Checkout — Gamanchi's"
                : route === 'admin'
                  ? "Admin — Gamanchi's"
                  : "Gamanchi's — 100% Natural Soaps";
  }, [route]);

  if (route.startsWith('soap/')) return <SoapDetailPage slug={route.slice('soap/'.length)} />;
  if (route === 'about') return <AboutPage />;
  if (route === 'contact') return <ContactPage />;
  if (route === 'shop') return <ShopPage />;
  if (route === 'checkout')
    return (
      <Suspense fallback={null}>
        <CheckoutPage />
      </Suspense>
    );
  if (route === 'admin')
    return (
      <Suspense fallback={null}>
        <AdminPage />
      </Suspense>
    );
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <CartProvider>
    <RoutedApp />
    <CartDrawer />
  </CartProvider>,
);

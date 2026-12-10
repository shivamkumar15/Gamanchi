import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AdminPage} from './AdminPage.tsx';
import App from './App.tsx';
import {CartDrawer, CartProvider} from './Cart.tsx';
import {CheckoutPage} from './components/CheckoutPage.tsx';
import {AboutPage, ContactPage, ShopPage, SoapDetailPage, currentRoute} from './pages.tsx';
import './index.css';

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
  if (route === 'checkout') return <CheckoutPage />;
  if (route === 'admin') return <AdminPage />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <CartProvider>
    <RoutedApp />
    <CartDrawer />
  </CartProvider>,
);

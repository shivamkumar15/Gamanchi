import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AdminPage} from './AdminPage.tsx';
import App from './App.tsx';
import {CartDrawer, CartProvider} from './Cart.tsx';
import {AboutPage, ContactPage, ShopPage, currentRoute} from './pages.tsx';
import './index.css';

function RoutedApp() {
  const [route, setRoute] = useState(currentRoute);

  useEffect(() => {
    const onChange = () => setRoute(currentRoute());
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);

  useEffect(() => {
    document.title =
      route === 'about'
        ? "About Us — Gamanchi's"
        : route === 'contact'
          ? "Contact Us — Gamanchi's"
          : route === 'shop'
            ? "Shop — Gamanchi's"
            : route === 'admin'
              ? "Admin — Gamanchi's"
              : "Gamanchi's — 100% Natural Soaps";
  }, [route]);

  if (route === 'about') return <AboutPage />;
  if (route === 'contact') return <ContactPage />;
  if (route === 'shop') return <ShopPage />;
  if (route === 'admin') return <AdminPage />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <CartProvider>
    <RoutedApp />
    <CartDrawer />
  </CartProvider>,
);

import {Suspense, lazy, useEffect, useState} from 'react';
import {createRoot, hydrateRoot} from 'react-dom/client';
import App from './App.tsx';
import {CartDrawer, CartProvider} from './Cart.tsx';
import {currentRoute} from './Layout.tsx';
import './index.css';

const ShopPage = lazy(() => import('./pages.tsx').then((m) => ({default: m.ShopPage})));
const SoapDetailPage = lazy(() => import('./pages.tsx').then((m) => ({default: m.SoapDetailPage})));
const AboutPage = lazy(() => import('./pages.tsx').then((m) => ({default: m.AboutPage})));
const ContactPage = lazy(() => import('./pages.tsx').then((m) => ({default: m.ContactPage})));
const PrivacyPage = lazy(() => import('./LegalPages.tsx').then((m) => ({default: m.PrivacyPage})));
const TermsPage = lazy(() => import('./LegalPages.tsx').then((m) => ({default: m.TermsPage})));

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
          : route === 'privacy'
            ? "Privacy Policy — Gamanchi's"
          : route === 'terms'
            ? "Terms of Service — Gamanchi's"
          : route === 'shop'
              ? "Shop — Gamanchi's"
              : route === 'checkout'
                ? "Checkout — Gamanchi's"
                : route === 'admin'
                  ? "Admin — Gamanchi's"
                  : "Gamanchi's — 100% Natural Soaps";
  }, [route]);

  if (route.startsWith('soap/'))
    return (
      <Suspense fallback={null}>
        <SoapDetailPage slug={route.slice('soap/'.length)} />
      </Suspense>
    );
  if (route === 'about')
    return (
      <Suspense fallback={null}>
        <AboutPage />
      </Suspense>
    );
  if (route === 'contact')
    return (
      <Suspense fallback={null}>
        <ContactPage />
      </Suspense>
    );
  if (route === 'shop')
    return (
      <Suspense fallback={null}>
        <ShopPage />
      </Suspense>
    );
  if (route === 'privacy')
    return (
      <Suspense fallback={null}>
        <PrivacyPage />
      </Suspense>
    );
  if (route === 'terms')
    return (
      <Suspense fallback={null}>
        <TermsPage />
      </Suspense>
    );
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

const rootEl = document.getElementById('root')!;
const appTree = (
  <CartProvider>
    <RoutedApp />
    <CartDrawer />
  </CartProvider>
);

if (resolveRoute() === 'home' && rootEl.hasChildNodes()) {
  hydrateRoot(rootEl, appTree);
} else {
  createRoot(rootEl).render(appTree);
}

import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AboutPage, ContactPage, currentRoute} from './pages.tsx';
import './index.css';

function RoutedApp() {
  const [route, setRoute] = useState(currentRoute);

  useEffect(() => {
    const onChange = () => setRoute(currentRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    document.title =
      route === 'about'
        ? "About Us — Gamanchi's"
        : route === 'contact'
          ? "Contact Us — Gamanchi's"
          : "Gamanchi's — 100% Natural Soaps";
  }, [route]);

  if (route === 'about') return <AboutPage />;
  if (route === 'contact') return <ContactPage />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(<RoutedApp />);

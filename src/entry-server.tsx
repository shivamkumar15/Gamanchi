import { renderToString } from 'react-dom/server';
import App from './App.tsx';
import { CartProvider } from './Cart.tsx';

export function renderHome(): string {
  return renderToString(
    <CartProvider>
      <App />
    </CartProvider>,
  );
}

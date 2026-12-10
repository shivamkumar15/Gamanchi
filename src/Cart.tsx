import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ShoppingBag, X } from 'lucide-react';
import {
  addItem,
  cartCount,
  cartTotal,
  loadCart,
  removeItem,
  repriceItems,
  saveCart,
  setQty,
  type CartItem,
} from './lib/cart-store';
import { formatPrice } from './lib/shopify';

interface CartApi {
  items: CartItem[];
  count: number;
  total: number;
  isOpen: boolean;
  add: (item: Omit<CartItem, 'qty'>, qty?: number, options?: { openDrawer?: boolean }) => void;
  setQuantity: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  openCart: () => void;
  closeCart: () => void;
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setItems(repriceItems(loadCart()));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveCart(items);
  }, [items, hydrated]);

  const add = useCallback(
    (item: Omit<CartItem, 'qty'>, qty = 1, options?: { openDrawer?: boolean }) => {
      setItems((current) => addItem(current, item, qty));
      if (options?.openDrawer !== false) setIsOpen(true);
    },
    [],
  );

  const setQuantity = useCallback((variantId: string, qty: number) => {
    setItems((current) => setQty(current, variantId, qty));
  }, []);

  const remove = useCallback((variantId: string) => {
    setItems((current) => removeItem(current, variantId));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartApi>(
    () => ({
      items,
      count: cartCount(items),
      total: cartTotal(items),
      isOpen,
      add,
      setQuantity,
      remove,
      clear,
      openCart,
      closeCart,
    }),
    [items, isOpen, add, setQuantity, remove, clear, openCart, closeCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used inside CartProvider');
  return cart;
}

export function CartButton() {
  const { count, openCart } = useCart();
  return (
    <button
      type="button"
      className="nav-bag-btn"
      onClick={openCart}
      aria-label={`Shopping bag, ${count} items`}
    >
      <ShoppingBag size={17} strokeWidth={1.5} />
      <span>({count})</span>
    </button>
  );
}

export function CartDrawer() {
  const { items, total, isOpen, closeCart, setQuantity, remove } = useCart();
  const [mounted, setMounted] = useState(isOpen);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), 340);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKeyDown);
    document.documentElement.classList.add('cart-lock');
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.documentElement.classList.remove('cart-lock');
    };
  }, [isOpen, closeCart]);

  if (!mounted) return null;

  return (
    <div className={`cart-overlay${shown ? ' is-open' : ''}`} onClick={closeCart}>
      <aside
        className="cart-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cart-head">
          <h2>Your Bag</h2>
          <button
            type="button"
            className="cart-close"
            onClick={closeCart}
            aria-label="Close bag"
            autoFocus
          >
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="cart-empty">
            <p>Your ritual bag is currently empty.</p>
            <a className="pill-btn dark" href="#/shop" onClick={closeCart}>
              EXPLORE THE COLLECTION →
            </a>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {items.map((item) => (
                <li className="cart-line" key={item.variantId}>
                  {item.image ? (
                    <img
                      src={item.image}
                      alt=""
                      width={68}
                      height={84}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="cart-line-ph" aria-hidden="true" />
                  )}
                  <div className="cart-line-body">
                    <p className="cart-line-title">{item.title}</p>
                    <p className="cart-line-price">
                      {formatPrice(item.price)}
                      {item.compareAt ? <s>{formatPrice(item.compareAt)}</s> : null}
                    </p>
                    <div className="cart-line-controls">
                      <div className="cart-qty">
                        <button
                          type="button"
                          onClick={() => setQuantity(item.variantId, item.qty - 1)}
                          aria-label={`Decrease quantity of ${item.title}`}
                        >
                          −
                        </button>
                        <span aria-live="polite">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => setQuantity(item.variantId, item.qty + 1)}
                          aria-label={`Increase quantity of ${item.title}`}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="cart-remove"
                        onClick={() => remove(item.variantId)}
                        aria-label={`Remove ${item.title}`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="cart-foot">
              <div className="cart-total">
                <span>Subtotal</span>
                <span>{formatPrice(total)}</span>
              </div>
              <p className="cart-note">UPI, Cards &amp; Netbanking secured by Cashfree.</p>
              <button
                type="button"
                className="pill-btn dark cart-checkout-btn"
                onClick={() => {
                  closeCart();
                  window.location.hash = '#/checkout';
                }}
              >
                PROCEED TO CHECKOUT →
              </button>
              <button type="button" className="cart-continue" onClick={closeCart}>
                Continue shopping
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cartApi } from "../api/services";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], total_items: 0, total_amount: "0.00" });

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== "customer") {
      setCart({ items: [], total_items: 0, total_amount: "0.00" });
      return;
    }
    try {
      const data = await cartApi.getCart();
      setCart(data);
    } catch {
      setCart({ items: [], total_items: 0, total_amount: "0.00" });
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (productId, quantity = 1) => {
    const updated = await cartApi.addItem({ product_id: productId, quantity });
    setCart(updated);
    return updated;
  };

  const updateItemQuantity = async (itemId, quantity) => {
    const updated = await cartApi.updateItem(itemId, { quantity });
    setCart(updated);
    return updated;
  };

  const removeItem = async (itemId) => {
    const updated = await cartApi.removeItem(itemId);
    setCart(updated);
    return updated;
  };

  const clearLocalCart = () => {
    setCart({ items: [], total_items: 0, total_amount: "0.00" });
  };

  return (
    <CartContext.Provider
      value={{ cart, refreshCart, addToCart, updateItemQuantity, removeItem, clearLocalCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}

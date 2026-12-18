import App from "./App";
import { useMatch } from "react-router-dom";
import { AuthProvider } from "./context/AuthProvider";
import { CartProvider } from "./context/CartProvider";
import { WishlistProvider } from "./context/WishlistProvider";

export default function SessionScope() {
  const admin = useMatch("/admin/*");
  if (admin)
    return (
      <AuthProvider key="admin" admin>
        <App />
      </AuthProvider>
    );
  return (
    <AuthProvider key="customer">
      <CartProvider>
        <WishlistProvider>
          <App />
        </WishlistProvider>
      </CartProvider>
    </AuthProvider>
  );
}

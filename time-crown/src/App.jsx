import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import MainLayout from './layouts/MainLayout';
import ProtectedAdminRoute from './components/ProtectedAdminRoute';
import ScrollToTop from './components/ScrollToTop';
import Loader from './components/Loader';
import Home from './pages/Home';

// Route-level code splitting: storefront pages load on demand, admin is a separate bundle.
const Shop = lazy(() => import('./pages/Shop'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const Cart = lazy(() => import('./pages/Cart'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'));
const Account = lazy(() => import('./pages/Account'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const NotFound = lazy(() => import('./pages/NotFound'));

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminProducts = lazy(() => import('./pages/admin/Products'));
const ProductEditor = lazy(() => import('./pages/admin/ProductEditor'));
const AdminCategories = lazy(() => import('./pages/admin/Categories'));
const AdminOrders = lazy(() => import('./pages/admin/Orders'));
const AdminOrderDetail = lazy(() => import('./pages/admin/OrderDetail'));
const AdminReviews = lazy(() => import('./pages/admin/Reviews'));
const AdminBanners = lazy(() => import('./pages/admin/Banners'));
const AdminCustomers = lazy(() => import('./pages/admin/Customers'));
const AdminSubscribers = lazy(() => import('./pages/admin/Subscribers'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <StoreProvider>
          <CartProvider>
            <WishlistProvider>
              <ScrollToTop />
              <Suspense fallback={<Loader full />}>
                <Routes>
                  <Route element={<MainLayout />}>
                    <Route index element={<Home />} />
                    <Route path="shop" element={<Shop />} />
                    <Route path="category/:categorySlug" element={<Shop />} />
                    <Route path="category/:categorySlug/:subSlug" element={<Shop />} />
                    <Route path="product/:slug" element={<ProductPage />} />
                    <Route path="cart" element={<Cart />} />
                    <Route path="wishlist" element={<Wishlist />} />
                    <Route path="checkout" element={<Checkout />} />
                    <Route path="order/:orderNumber" element={<OrderConfirmation />} />
                    <Route path="track-order" element={<OrderConfirmation />} />
                    <Route path="account" element={<Account />} />
                    <Route path="reset-password" element={<ResetPassword />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>

                  <Route path="admin/login" element={<AdminLogin />} />
                  <Route
                    path="admin"
                    element={(
                      <ProtectedAdminRoute>
                        <AdminLayout />
                      </ProtectedAdminRoute>
                    )}
                  >
                    <Route index element={<Dashboard />} />
                    <Route path="products" element={<AdminProducts />} />
                    <Route path="products/new" element={<ProductEditor />} />
                    <Route path="products/:id" element={<ProductEditor />} />
                    <Route path="categories" element={<AdminCategories />} />
                    <Route path="orders" element={<AdminOrders />} />
                    <Route path="orders/:id" element={<AdminOrderDetail />} />
                    <Route path="reviews" element={<AdminReviews />} />
                    <Route path="banners" element={<AdminBanners />} />
                    <Route path="customers" element={<AdminCustomers />} />
                    <Route path="subscribers" element={<AdminSubscribers />} />
                    <Route path="settings" element={<AdminSettings />} />
                  </Route>
                </Routes>
              </Suspense>
            </WishlistProvider>
          </CartProvider>
        </StoreProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
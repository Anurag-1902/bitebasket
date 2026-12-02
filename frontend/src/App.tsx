import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import ProtectedRoute from './components/ProtectedRoute'
import AdminLayout from './layouts/AdminLayout'
import CustomerLayout from './layouts/CustomerLayout'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Home from './pages/Home'
import Login from './pages/Login'
import MyOrders from './pages/MyOrders'
import NotFound from './pages/NotFound'
import OrderTracking from './pages/OrderTracking'
import Profile from './pages/Profile'
import Register from './pages/Register'
import RestaurantDetail from './pages/RestaurantDetail'
import Restaurants from './pages/Restaurants'
import AdminDelivery from './pages/admin/AdminDelivery'
import AdminMenu from './pages/admin/AdminMenu'
import AdminOrders from './pages/admin/AdminOrders'
import AdminRestaurants from './pages/admin/AdminRestaurants'
import Dashboard from './pages/admin/Dashboard'
import ServiceMonitor from './pages/admin/ServiceMonitor'
import { useAuth } from './store/auth'

export default function App() {
  const restore = useAuth((state) => state.restore)

  // One call on load: ask the user service who this token belongs to.
  useEffect(() => {
    void restore()
  }, [restore])

  return (
    <Routes>
      {/* ---------------------------- customer ---------------------------- */}
      <Route element={<CustomerLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/restaurants" element={<Restaurants />} />
        <Route path="/restaurants/:restaurantId" element={<RestaurantDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <MyOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:orderId"
          element={
            <ProtectedRoute>
              <OrderTracking />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* ------------------------------ auth ------------------------------ */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* ------------------------------ admin ----------------------------- */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="restaurants" element={<AdminRestaurants />} />
        <Route path="restaurants/:restaurantId" element={<AdminMenu />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="delivery" element={<AdminDelivery />} />
        <Route path="services" element={<ServiceMonitor />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  )
}

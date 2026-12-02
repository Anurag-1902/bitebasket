/**
 * Types mirroring the services' OpenAPI contracts.
 *
 * Grouped by the service that owns each shape, because that is the real
 * boundary: a change to `Order` comes from the order service, and nothing
 * the restaurant service does can alter it.
 */

/* ---------------------------- user service ---------------------------- */
export type Role = 'CUSTOMER' | 'ADMIN'

export interface User {
  id: string
  full_name: string
  email: string
  phone: string | null
  role: Role
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}

export interface Address {
  id: string
  user_id: string
  label: string
  line1: string
  landmark: string | null
  city: string
  pincode: string
  is_default: boolean
  created_at: string
}

export type AddressInput = Omit<Address, 'id' | 'user_id' | 'created_at'>

export interface UserStats {
  total_customers: number
  total_admins: number
  customers_this_week: number
}

/* ------------------------- restaurant service ------------------------- */
export interface Category {
  id: string
  name: string
  slug: string
  image_key: string
}

export interface MenuItem {
  id: string
  restaurant_id: string
  category_id: string | null
  name: string
  description: string
  price: string
  image_key: string
  is_vegetarian: boolean
  is_available: boolean
  is_bestseller: boolean
}

export interface Restaurant {
  id: string
  name: string
  slug: string
  description: string
  cuisine: string
  area: string
  image_key: string
  rating: string
  rating_count: number
  delivery_fee: string
  delivery_minutes: number
  price_for_two: string
  is_active: boolean
}

export interface MenuSection {
  category: string
  items: MenuItem[]
}

export interface RestaurantDetail extends Restaurant {
  menu: MenuSection[]
}

export interface DishSearchResult extends MenuItem {
  restaurant_name: string
  restaurant_slug: string
  restaurant_rating: string
  delivery_minutes: number
}

export interface CatalogueStats {
  total_restaurants: number
  active_restaurants: number
  total_menu_items: number
  unavailable_menu_items: number
}

export interface RestaurantInput {
  name: string
  description: string
  cuisine: string
  area: string
  image_key: string
  rating: string
  rating_count: number
  delivery_fee: string
  delivery_minutes: number
  price_for_two: string
  is_active: boolean
}

export interface MenuItemInput {
  name: string
  description: string
  price: string
  category_id: string | null
  image_key: string
  is_vegetarian: boolean
  is_available: boolean
  is_bestseller: boolean
}

/* ---------------------------- order service ---------------------------- */
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'PAYMENT_FAILED'

export type PaymentMethod = 'ONLINE' | 'COD'

export interface OrderItem {
  menu_item_id: string
  name: string
  unit_price: string
  quantity: number
  line_total: string
  is_vegetarian: boolean
  image_key: string
}

export interface StatusEvent {
  status: OrderStatus
  note: string
  source: string
  created_at: string
}

export interface SagaStep {
  step: string
  status: 'STARTED' | 'DONE' | 'FAILED' | 'COMPENSATED'
  compensation: string
  detail: string
  created_at: string
  compensated_at: string | null
}

export interface Order {
  id: string
  order_number: string
  customer_id: string
  customer_name: string
  restaurant_id: string
  restaurant_name: string
  delivery_address: string
  status: OrderStatus
  payment_method: PaymentMethod
  payment_status: string
  payment_id: string | null
  subtotal: string
  delivery_fee: string
  tax: string
  total: string
  delivery_id: string | null
  delivery_partner_name: string | null
  delivery_partner_phone: string | null
  estimated_minutes: number | null
  cancel_reason: string | null
  placed_at: string
  updated_at: string
  delivered_at: string | null
  items: OrderItem[]
  history: StatusEvent[]
}

export interface OrderStats {
  total_orders: number
  active_orders: number
  delivered_orders: number
  cancelled_orders: number
  gross_order_value: string
  status_breakdown: Record<string, number>
}

/* --------------------------- payment service --------------------------- */
export interface Payment {
  id: string
  order_id: string
  order_number: string
  customer_id: string
  method: PaymentMethod
  status: string
  amount: string
  reference: string
  failure_reason: string | null
  created_at: string
  settled_at: string | null
}

export interface PaymentStats {
  collected_revenue: string
  pending_collection: string
  refunded: string
  successful_payments: number
  failed_payments: number
  status_breakdown: Record<string, number>
}

/* -------------------------- delivery service -------------------------- */
export type DeliveryStatus =
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'

export interface DeliveryPartner {
  id: string
  name: string
  phone: string
  vehicle: string
  zone: string
  rating: string
  is_active: boolean
  active_deliveries: number
  total_deliveries: number
}

export interface Delivery {
  id: string
  order_id: string
  order_number: string
  customer_id: string
  status: DeliveryStatus
  pickup_name: string
  drop_address: string
  eta_minutes: number
  assigned_at: string
  delivered_at: string | null
  partner: DeliveryPartner | null
}

export interface DeliveryStats {
  total_partners: number
  available_partners: number
  active_deliveries: number
  completed_deliveries: number
  status_breakdown: Record<string, number>
}

/* ------------------------ notification service ------------------------ */
export interface Notification {
  id: string
  order_id: string | null
  order_number: string
  category: 'ORDER' | 'PAYMENT' | 'DELIVERY'
  title: string
  body: string
  is_read: boolean
  created_at: string
}

export interface NotificationFeed {
  unread_count: number
  notifications: Notification[]
}

export interface ConsumerStats {
  queue: string
  bound_event_types: string[]
  notifications_stored: number
  unread: number
  events_processed: number
  last_event_at: string | null
}

/* ------------------------- gateway: composed -------------------------- */
export interface CheckoutRequest {
  restaurant_id: string
  items: { menu_item_id: string; quantity: number }[]
  delivery_address: string
  payment_method: PaymentMethod
  force_outcome?: 'success' | 'failure' | null
}

export interface CheckoutResponse {
  order: Order
  payment: Payment | null
  warning: string | null
}

export interface DashboardResponse {
  customers: UserStats | null
  catalogue: CatalogueStats | null
  orders: OrderStats | null
  payments: PaymentStats | null
  delivery: DeliveryStats | null
  unavailable: string[]
}

/* ------------------------- gateway: monitoring ------------------------- */
export interface ServiceHealth {
  key: string
  name: string
  role: string
  port: number
  url: string
  database: string
  status: 'up' | 'degraded' | 'down'
  response_time_ms: number | null
  database_status: string
  detail: string
  last_checked: string
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded'
  checked_at: string
  gateway: { name: string; port: number; status: string; role: string }
  services: ServiceHealth[]
}

export interface EventFlow {
  event: string
  publisher: string
  consumers: string[]
  effect: string
}

export interface Architecture {
  services: { key: string; name: string; port: number; database: string; role: string }[]
  synchronous_calls: { from: string; to: string; why: string }[]
  events: EventFlow[]
}

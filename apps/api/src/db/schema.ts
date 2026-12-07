import type { Db } from './connection'

// Mỗi phần tử là một câu lệnh riêng, chạy lần lượt.
const statements: string[] = [
  `create table areas (
    id integer primary key,
    name text not null,
    lat real not null,
    lng real not null
  )`,

  // email lưu chữ thường, duy nhất (BR15)
  `create table users (
    id integer primary key autoincrement,
    name text not null,
    email text not null,
    phone text not null,
    password_hash text not null,
    role text not null check (role in ('customer', 'restaurant', 'shipper', 'admin')),
    is_locked integer not null default 0,
    created_at text not null
  )`,
  `create unique index ux_users_email on users(email)`,
  `create unique index ux_users_phone on users(phone)`,
  `create index ix_users_role on users(role)`,

  `create table addresses (
    id integer primary key autoincrement,
    user_id integer not null references users(id) on delete cascade,
    label text not null,
    recipient_name text not null,
    phone text not null,
    street text not null,
    area_id integer not null references areas(id),
    is_default integer not null default 0
  )`,
  `create index ix_addresses_user on addresses(user_id)`,

  `create table restaurants (
    id integer primary key autoincrement,
    owner_id integer not null unique references users(id),
    name text not null,
    name_search text not null,
    description text not null default '',
    cuisine text not null,
    area_id integer not null references areas(id),
    street text not null,
    phone text not null,
    open_time text not null,
    close_time text not null,
    is_open integer not null default 1,
    delivery_radius_km real not null,
    prep_minutes integer not null,
    art_seed integer not null,
    image_url text,
    status text not null check (status in ('pending', 'approved', 'rejected', 'suspended')),
    reject_reason text,
    created_at text not null
  )`,
  `create index ix_restaurants_status on restaurants(status, cuisine)`,
  `create index ix_restaurants_area on restaurants(area_id)`,

  // BR17: tên danh mục duy nhất trong quán, không phân biệt hoa thường
  `create table categories (
    id integer primary key autoincrement,
    restaurant_id integer not null references restaurants(id) on delete cascade,
    name text not null,
    name_key text not null,
    sort_order integer not null default 0,
    deleted_at text
  )`,
  // danh mục đã xóa mềm không tính vào quy tắc duy nhất, để quán tạo lại cùng tên được
  `create unique index ux_categories_name on categories(restaurant_id, name_key) where deleted_at is null`,

  // BR17: tên món duy nhất trong danh mục (món đã xóa mềm không tính)
  `create table dishes (
    id integer primary key autoincrement,
    restaurant_id integer not null references restaurants(id) on delete cascade,
    category_id integer not null references categories(id),
    name text not null,
    name_key text not null,
    name_search text not null,
    description text not null default '',
    price integer not null check (price > 0),
    is_available integer not null default 1,
    art_kind text not null,
    art_seed integer not null,
    image_url text,
    sort_order integer not null default 0,
    deleted_at text
  )`,
  `create unique index ux_dishes_name on dishes(category_id, name_key) where deleted_at is null`,
  `create index ix_dishes_restaurant on dishes(restaurant_id, deleted_at)`,
  `create index ix_dishes_search on dishes(name_search)`,

  // BR16: mã khuyến mãi lưu viết hoa, duy nhất
  `create table promotions (
    id integer primary key autoincrement,
    code text not null,
    description text not null,
    type text not null check (type in ('percent', 'amount', 'freeship')),
    value integer not null default 0,
    max_discount integer,
    min_order integer not null default 0,
    usage_limit integer,
    used_count integer not null default 0,
    starts_at text not null,
    expires_at text not null,
    active integer not null default 1
  )`,
  `create unique index ux_promotions_code on promotions(code)`,

  // Đơn hàng giữ bản chụp giá, phí và địa chỉ giao (BR11)
  `create table orders (
    id integer primary key autoincrement,
    code text not null,
    customer_id integer not null references users(id),
    restaurant_id integer not null references restaurants(id),
    shipper_id integer references users(id),
    status text not null,
    payment_method text not null check (payment_method in ('cod', 'online')),
    payment_status text not null check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
    recipient_name text not null,
    recipient_phone text not null,
    street text not null,
    area_id integer not null references areas(id),
    distance_km real not null,
    subtotal integer not null,
    delivery_fee integer not null,
    discount integer not null default 0,
    total integer not null,
    promo_id integer references promotions(id),
    promo_code text,
    promo_counted integer not null default 0,
    note text,
    cancel_reason text,
    reject_reason text,
    fail_reason text,
    confirm_deadline text,
    placed_at text,
    delivered_at text,
    created_at text not null,
    updated_at text not null
  )`,
  `create unique index ux_orders_code on orders(code)`,
  `create index ix_orders_customer on orders(customer_id, created_at)`,
  `create index ix_orders_restaurant on orders(restaurant_id, status, created_at)`,
  `create index ix_orders_shipper on orders(shipper_id, status)`,
  `create index ix_orders_status on orders(status, confirm_deadline)`,
  `create index ix_orders_created on orders(created_at)`,

  `create table order_items (
    id integer primary key autoincrement,
    order_id integer not null references orders(id) on delete cascade,
    dish_id integer references dishes(id) on delete set null,
    name text not null,
    unit_price integer not null,
    quantity integer not null check (quantity > 0),
    note text
  )`,
  `create index ix_order_items_order on order_items(order_id)`,
  `create index ix_order_items_dish on order_items(dish_id)`,

  // NFR08: mỗi lần đổi trạng thái hoặc gán shipper là một dòng
  `create table order_events (
    id integer primary key autoincrement,
    order_id integer not null references orders(id) on delete cascade,
    status text not null,
    at text not null,
    actor_role text not null,
    actor_id integer,
    actor_name text,
    note text
  )`,
  `create index ix_order_events_order on order_events(order_id, id)`,

  `create table payments (
    id integer primary key autoincrement,
    order_id integer not null references orders(id) on delete cascade,
    kind text not null check (kind in ('charge', 'refund')),
    status text not null check (status in ('success', 'failed')),
    amount integer not null,
    reference text,
    at text not null
  )`,
  `create index ix_payments_order on payments(order_id)`,

  `create table reviews (
    id integer primary key autoincrement,
    order_id integer not null unique references orders(id) on delete cascade,
    restaurant_id integer not null references restaurants(id),
    customer_id integer not null references users(id),
    rating integer not null check (rating between 1 and 5),
    comment text,
    created_at text not null
  )`,
  `create index ix_reviews_restaurant on reviews(restaurant_id, created_at)`,

  `create table review_dishes (
    review_id integer not null references reviews(id) on delete cascade,
    dish_id integer not null references dishes(id),
    rating integer not null check (rating between 1 and 5),
    primary key (review_id, dish_id)
  )`,
  `create index ix_review_dishes_dish on review_dishes(dish_id)`,

  `create table audit_log (
    id integer primary key autoincrement,
    at text not null,
    actor_id integer,
    actor_name text,
    action text not null,
    entity text not null,
    entity_id integer,
    detail text
  )`,
  `create index ix_audit_at on audit_log(at)`,
]

const SCHEMA_VERSION = 1

export function applySchema(db: Db) {
  const row = db.prepare('pragma user_version').get() as { user_version: number }
  if (row.user_version >= SCHEMA_VERSION) return
  db.exec('begin')
  try {
    for (const s of statements) db.exec(s)
    db.exec(`pragma user_version = ${SCHEMA_VERSION}`)
    db.exec('commit')
  } catch (e) {
    db.exec('rollback')
    throw e
  }
}

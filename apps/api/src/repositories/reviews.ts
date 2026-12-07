import { all, get, run, scalar, type Db } from '../db/connection'

export interface ReviewRow { id: number; order_id: number; restaurant_id: number; customer_id: number; rating: number; comment: string | null; created_at: string; customer_name: string }
const base = 'select rv.*, u.name as customer_name from reviews rv join users u on u.id = rv.customer_id'

export const reviewByOrder = (db: Db, orderId: number) => get<ReviewRow>(db, `${base} where rv.order_id = ?`, orderId)
export const insertReview = (db: Db, r: { orderId: number; restaurantId: number; customerId: number; rating: number; comment: string | null; createdAt: string }) =>
  run(db, 'insert into reviews(order_id, restaurant_id, customer_id, rating, comment, created_at) values (?, ?, ?, ?, ?, ?)', r.orderId, r.restaurantId, r.customerId, r.rating, r.comment, r.createdAt).id
export const insertReviewDish = (db: Db, reviewId: number, dishId: number, rating: number) =>
  run(db, 'insert into review_dishes(review_id, dish_id, rating) values (?, ?, ?)', reviewId, dishId, rating)
export const dishRatingsOf = (db: Db, reviewId: number) =>
  all<{ dish_id: number; dish_name: string; rating: number }>(
    db, 'select rd.dish_id, d.name as dish_name, rd.rating from review_dishes rd join dishes d on d.id = rd.dish_id where rd.review_id = ? order by d.id', reviewId,
  )
export function listReviews(db: Db, restaurantId: number, limit: number, offset: number) {
  const total = scalar(db, 'select count(*) from reviews where restaurant_id = ?', restaurantId)
  const rows = all<ReviewRow>(db, `${base} where rv.restaurant_id = ? order by rv.id desc limit ? offset ?`, restaurantId, limit, offset)
  return { rows, total }
}

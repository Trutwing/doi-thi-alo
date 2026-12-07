import { Router } from 'express'
import { z } from 'zod'
import type { Ctx } from '../context'
import { COOKIE_NAME, requireAuth, requireRole, viewerOf } from '../middleware/auth'
import { bodyOf, validate } from '../middleware/validate'
import * as auth from '../services/authService'
import * as addr from '../services/addressService'
import { toUser } from '../services/common'
import { userById } from '../repositories/users'
import { addressBody, email, id, loginBody, name, password, phone, registerBody, registerRestaurantBody } from './schemas'
import type { Response } from 'express'

function setSession(ctx: Ctx, res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax', secure: ctx.config.cookieSecure, maxAge: 12 * 3600 * 1000, path: '/' })
}

export function authRoutes(ctx: Ctx) {
  const r = Router()

  r.post('/auth/register', validate(registerBody), (req, res) => {
    const user = auth.register(ctx, bodyOf(req))
    setSession(ctx, res, auth.signToken(ctx, user))
    res.status(201).json({ user })
  })
  r.post('/auth/register-restaurant', validate(registerRestaurantBody), (req, res) => {
    const user = auth.registerRestaurant(ctx, bodyOf(req))
    setSession(ctx, res, auth.signToken(ctx, user))
    res.status(201).json({ user })
  })
  r.post('/auth/login', validate(loginBody), (req, res) => {
    const { identifier, password: pw } = bodyOf<{ identifier: string; password: string }>(req)
    const { user, token } = auth.login(ctx, identifier, pw, req.ip ?? 'local')
    setSession(ctx, res, token)
    res.json({ user })
  })
  r.post('/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure: ctx.config.cookieSecure, path: '/' })
    res.status(204).end()
  })
  // Dành cho giao diện lúc mở trang: khách vãng lai nhận `{ user: null }` (200) thay vì lỗi 401 hiện đỏ trong console.
  r.get('/auth/session', (req, res) => {
    res.json({ user: req.viewer ? toUser(ctx.db, userById(ctx.db, req.viewer.id)!) : null })
  })
  r.get('/auth/me', requireAuth(), (req, res) => {
    res.json({ user: toUser(ctx.db, userById(ctx.db, viewerOf(req).id)!) })
  })

  r.patch('/me', requireAuth(), validate(z.object({ name: name.optional(), email: email.optional(), phone: phone.optional() })), (req, res) => {
    res.json({ user: auth.updateProfile(ctx, viewerOf(req), bodyOf(req)) })
  })
  r.post('/me/password', requireAuth(), validate(z.object({ currentPassword: z.string().min(1), newPassword: password })), (req, res) => {
    const b = bodyOf<{ currentPassword: string; newPassword: string }>(req)
    auth.changePassword(ctx, viewerOf(req), b.currentPassword, b.newPassword)
    res.status(204).end()
  })

  // sổ địa chỉ (FR03), chỉ khách
  r.get('/me/addresses', requireRole('customer'), (req, res) => res.json(addr.listAddresses(ctx, viewerOf(req))))
  r.post('/me/addresses', requireRole('customer'), validate(addressBody), (req, res) => res.status(201).json(addr.createAddress(ctx, viewerOf(req), bodyOf(req))))
  r.patch('/me/addresses/:id', requireRole('customer'), validate(addressBody.partial()), (req, res) =>
    res.json(addr.editAddress(ctx, viewerOf(req), id.parse(req.params.id), bodyOf(req))))
  r.delete('/me/addresses/:id', requireRole('customer'), (req, res) => {
    addr.removeAddress(ctx, viewerOf(req), id.parse(req.params.id))
    res.status(204).end()
  })
  return r
}

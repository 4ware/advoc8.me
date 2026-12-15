import { app } from '@/lib/server'

// The Elysia instance handles routing; Next.js must not prerender it.
export const dynamic = 'force-dynamic'

export const GET = app.fetch
export const POST = app.fetch
export const PUT = app.fetch
export const PATCH = app.fetch
export const DELETE = app.fetch
export const HEAD = app.fetch
export const OPTIONS = app.fetch

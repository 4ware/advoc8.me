import { describe, expect, test } from 'bun:test'
import { Elysia } from 'elysia'
import { createOpenApi } from '@/lib/openapi'
import { app } from '@/lib/server'

const get = (path: string) => new Request(`http://localhost:3000${path}`)

describe('OpenAPI', () => {
  test('documents routes with their zod schemas', async () => {
    const response = await app.handle(get('/api/openapi/json'))
    expect(response.status).toBe(200)
    const document = await response.json()

    expect(document.info.title).toBe('advoc8.me API')
    expect(Object.keys(document.paths)).toContain('/api/team/invitations')
    expect(Object.keys(document.paths)).toContain('/api/cases/{id}/parties/{partyId}')
    expect(Object.keys(document.paths)).toContain('/api/billing/invoices/{id}/issue')
    expect(Object.keys(document.paths)).toContain('/api/documents/{id}/versions/{version}/file')
    expect(Object.keys(document.paths)).toContain('/api/versions/')
    expect(Object.keys(document.paths)).toContain('/api/controlling/revenue')
    // Better Auth's catch-all stays hidden.
    expect(Object.keys(document.paths).join()).not.toContain('/api/auth')
    const { get: health } = document.paths['/api/health']
    expect(health.summary).toBe('Health check')
    expect(
      health.responses['200'].content['application/json'].schema
    ).toMatchObject({
      type: 'object',
      properties: { status: { const: 'ok' }, uptime: { type: 'number' } },
      required: ['status', 'uptime'],
    })
  })

  test('serves the reference page, which loads that document', async () => {
    const response = await app.handle(get('/api/openapi'))
    expect(response.headers.get('content-type')).toContain('text/html')
    const url = (await response.text()).match(/&quot;url&quot;:&quot;(.+?)&quot;/)
    expect(new URL(url![1], 'http://localhost:3000/api/openapi').pathname).toBe(
      '/api/openapi/json'
    )
  })

  test('is not served when disabled', async () => {
    const disabled = new Elysia({ prefix: '/api' }).use(createOpenApi(false))
    for (const path of ['/api/openapi', '/api/openapi/json']) {
      expect((await disabled.handle(get(path))).status).toBe(404)
    }
  })
})

// Every backend call goes through here. Throws an Error with a readable message.
export async function api(path, options) {
  const response = await fetch(`/api${path}`, options)
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = body?.detail
    throw new Error(typeof detail === 'string' ? detail : 'Something went wrong. Please try again.')
  }
  return body
}

const sendJson = (method) => (path, data) =>
  api(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

export const postJson = sendJson('POST')
export const putJson = sendJson('PUT')

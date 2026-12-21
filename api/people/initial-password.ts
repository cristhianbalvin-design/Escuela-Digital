import { handleInitialPassword } from '../_lib/initial-password.js'
import { readEnv } from '../_lib/env.js'

export async function POST(request: Request): Promise<Response> {
  return handleInitialPassword(request, readEnv())
}

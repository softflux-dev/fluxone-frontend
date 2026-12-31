import { tokenStorage } from './tokenStorage'

let sessionListener

export function registerSessionListener(listener) {
  sessionListener = listener
}

export async function syncSessionToStore(session, signOutReason) {
  // A successful login can supersede a pending sign-out.
  await Promise.resolve()
  try {
    if (!session && tokenStorage.getToken()) return
    sessionListener?.(session, signOutReason)
  } catch {
    // Storage is already updated even if the store is unavailable.
  }
}

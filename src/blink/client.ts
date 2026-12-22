import { createClient } from '@blinkdotnew/sdk'

export const blink = createClient({
  projectId: import.meta.env.VITE_BLINK_PROJECT_ID || 'hello-hub-fed5we9s',
  publishableKey: import.meta.env.VITE_BLINK_PUBLISHABLE_KEY || 'blnk_pk_pK5p2c5GQA0JOhuM2kNUfQMb0hXbDZWV',
  authRequired: false,
  auth: { mode: 'managed' },
})

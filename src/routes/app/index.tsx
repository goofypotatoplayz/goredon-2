import { createFileRoute, redirect } from '@tanstack/react-router'

/** There is only the game. Old links to the pilot's terminal land on the docket. */
export const Route = createFileRoute('/app/')({ beforeLoad: () => { throw redirect({ to: '/' }) } })

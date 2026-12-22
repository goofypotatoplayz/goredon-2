import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Compass, Shield, Award, Rocket, ArrowLeft } from 'lucide-react'

export const Route = createFileRoute('/app/')({
  head: () => ({
    meta: [
      { title: 'Mission Terminal · AP3X' },
      { name: 'description', content: 'AP3X expedition telemetry and pilot records.' },
    ],
  }),
  component: DashboardHome,
})

function DashboardHome() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-mono text-2xl font-semibold tracking-tight text-[#fefefe]">
            AP3X // MISSION TERMINAL
          </h1>
          <p className="mt-1 font-mono text-xs uppercase tracking-wider text-[#cbcccc]">
            Orbital vessel status, mission telemetry, and pilot expedition archives.
          </p>
        </div>
        <a
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-[#05cdff]/40 bg-[#05cdff]/15 px-4 py-2 font-mono text-xs uppercase tracking-wider text-[#05cdff] transition hover:bg-[#05cdff] hover:text-[#050505]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Return to Flight Deck
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="border-[#c5ffd3]/25 bg-[#081315]/80 text-[#fefefe]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-mono text-xs uppercase tracking-wider text-[#c5ffd3]">
              Vessel Telemetry
            </CardTitle>
            <Rocket className="h-4 w-4 text-[#05cdff]" />
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">Systems Nominal</p>
            <p className="mt-1 text-xs text-[#cbcccc]">
              Telepresence link stable. Zero-gravity propulsion and inertial stabilizers calibrated.
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#c5ffd3]/25 bg-[#081315]/80 text-[#fefefe]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-mono text-xs uppercase tracking-wider text-[#c5ffd3]">
              Exploration Sectors
            </CardTitle>
            <Compass className="h-4 w-4 text-[#05cdff]" />
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">2 Active Zones</p>
            <p className="mt-1 text-xs text-[#cbcccc]">
              Orbital Station Flight Deck & Pinecrest Lake Park. Waypoints synced.
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#c5ffd3]/25 bg-[#081315]/80 text-[#fefefe]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-mono text-xs uppercase tracking-wider text-[#c5ffd3]">
              Chassis Integrity
            </CardTitle>
            <Shield className="h-4 w-4 text-[#05cdff]" />
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">100 HP Standard</p>
            <p className="mt-1 text-xs text-[#cbcccc]">
              Reinforced telepresence chassis with real-time suit destruction safeguards.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

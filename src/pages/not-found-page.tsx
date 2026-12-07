import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-16">
      <h1 className="text-3xl leading-tight font-bold tracking-tight">Diese Seite gibt es nicht</h1>
      <p className="text-muted-foreground">Der Link ist veraltet oder enthält einen Tippfehler.</p>
      <Button asChild className="h-12 px-5 text-base">
        <Link to="/">Zu den offenen Stellen</Link>
      </Button>
    </div>
  )
}

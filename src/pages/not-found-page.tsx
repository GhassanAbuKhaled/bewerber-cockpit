import { Link } from 'react-router'
import { BrandMark } from '@/components/brand'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-16">
      <BrandMark className="size-10 text-petrol-700" />
      <h1 className="display mt-6 text-4xl">Diese Seite gibt es nicht</h1>
      <p className="mt-3 text-lg text-muted-foreground">Der Link ist veraltet oder enthält einen Tippfehler.</p>
      <div className="mt-7 flex flex-wrap gap-2">
        <Button asChild size="lg">
          <Link to="/">Zur Startseite</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/stellen">Offene Stellen ansehen</Link>
        </Button>
      </div>
    </div>
  )
}

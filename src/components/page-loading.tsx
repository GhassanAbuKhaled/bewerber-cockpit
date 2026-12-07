import { BrandMark } from '@/components/brand'

export function PageLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Wird geladen">
      <BrandMark className="size-8 animate-sweep text-petrol-700" />
    </div>
  )
}

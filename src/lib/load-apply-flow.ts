type ApplyFlowModule = typeof import('@/components/apply-flow')

let loaded: ApplyFlowModule | undefined
let loading: Promise<ApplyFlowModule> | undefined

/**
 * The short application form (validation, animation engine) is its own chunk.
 * A deep link paints the job first and fetches the form right after; the job
 * list fetches it ahead of time, while the visitor is still choosing.
 */
export function loadApplyFlow(): Promise<ApplyFlowModule> {
  loading ??= import('@/components/apply-flow').then(
    (module) => {
      loaded = module
      return module
    },
    (error: unknown) => {
      // Offline for a moment: the next call tries again.
      loading = undefined
      throw error
    },
  )
  return loading
}

/** The form's code if it is in the browser already, for example because the job list fetched it ahead. */
export function loadedApplyFlow(): ApplyFlowModule | undefined {
  return loaded
}

import type { Application } from './queries'

export function fullName(application: Pick<Application, 'first_name' | 'last_name'>): string {
  return `${application.first_name} ${application.last_name}`
}

/** What the live demo remembers about the application it just sent from the phone. */
export interface Submission {
  firstName: string
  lastName: string
  /** When the form reported success (browser clock). */
  at: number
}

/** The row in the cockpit that belongs to that application. */
export function findSubmitted<T extends Pick<Application, 'first_name' | 'last_name' | 'created_at'>>(
  applications: readonly T[] | undefined,
  submission: Submission | null,
): T | undefined {
  if (!applications || !submission) return undefined
  return applications.find(
    (application) =>
      application.first_name === submission.firstName &&
      application.last_name === submission.lastName &&
      // Two minutes of slack for clocks that disagree.
      Date.parse(application.created_at) >= submission.at - 120_000,
  )
}

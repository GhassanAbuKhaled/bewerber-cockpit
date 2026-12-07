import { describe, expect, it } from 'vitest'
import { applicationSchema, JOB_GROUPS } from '@shared/application-schema.ts'
import { addDays, toIsoDate } from './format'
import { randomSampleApplicant } from './sample-applicants'

/** Deterministic stand-in for Math.random. */
function sequence(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
}

describe('randomSampleApplicant', () => {
  it('always produces an application the server would accept', () => {
    for (const jobGroup of [...JOB_GROUPS, undefined]) {
      for (let seed = 1; seed <= 40; seed++) {
        const { startInDays, ...sample } = randomSampleApplicant(jobGroup, sequence(seed))
        const result = applicationSchema.safeParse({
          ...sample,
          job_id: 'a1000000-0000-4000-8000-000000000001',
          earliest_start: toIsoDate(addDays(new Date(), startInDays)),
          consent: true,
        })
        expect(result.success, JSON.stringify(result.error?.issues)).toBe(true)
      }
    }
  })

  it('uses only reserved phone ranges and the example.com domain', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const sample = randomSampleApplicant('pflegefachkraft', sequence(seed))
      expect(sample.phone).toMatch(/^(0171 39200\d{2}|0176 040690\d{2})$/)
      expect(sample.email).toMatch(/^[a-z]+\.[a-z]+@example\.com$/)
    }
  })

  it('matches the profession of the job and falls back to Pflegefachkraft', () => {
    expect(randomSampleApplicant('mfa', sequence(3)).job_group).toBe('mfa')
    expect(randomSampleApplicant(undefined, sequence(3)).job_group).toBe('pflegefachkraft')
  })

  it('survives the edges of the random range', () => {
    expect(() => randomSampleApplicant('pflegefachkraft', () => 0)).not.toThrow()
    expect(() => randomSampleApplicant('pflegefachkraft', () => 0.999999)).not.toThrow()
  })
})

/**
 * Loads an exported n8n workflow and runs the JavaScript of its Code nodes,
 * so the rules inside a workflow can be tested without a running n8n.
 */
import { readFileSync } from 'node:fs'

export interface WorkflowNode {
  name: string
  type: string
  parameters: {
    jsCode?: string
    queryParameters?: { parameters: { name: string; value: string }[] }
  }
}

interface Item {
  json: Record<string, unknown>
}

/** What the code of a node can read from n8n. */
export interface RunContext {
  /** Items arriving at the node. */
  input: unknown[]
  /** Output of earlier nodes, by node name: `$('Name').first().json`. */
  nodes?: Record<string, unknown>
  runIndex?: number
}

export function loadWorkflow(fileName: string) {
  const raw = readFileSync(new URL(`../../n8n/${fileName}`, import.meta.url), 'utf8')
  // The n8n CLI exports a list with one workflow, the editor a single object.
  const parsed = JSON.parse(raw) as { nodes: WorkflowNode[] } | { nodes: WorkflowNode[] }[]
  const workflow = Array.isArray(parsed) ? parsed[0] : parsed

  function node(name: string): WorkflowNode {
    const found = workflow.nodes.find((candidate) => candidate.name === name)
    if (!found) throw new Error(`node "${name}" not found in ${fileName}`)
    return found
  }

  /** Runs a Code node the way n8n does and returns the json of its first output item. */
  function runCode(name: string, context: RunContext): Record<string, unknown> {
    const code = node(name).parameters.jsCode
    if (!code) throw new Error(`node "${name}" has no code`)
    const items = context.input.map((json) => ({ json }))
    // The code comes from the checked-in workflow file of this repository, never from user input.
    const run = new Function('$input', '$', '$now', '$runIndex', code) as (
      $input: { first: () => { json: unknown }; all: () => { json: unknown }[] },
      $: (nodeName: string) => { first: () => { json: unknown } },
      $now: { toFormat: (format: string) => string; toISO: () => string },
      $runIndex: number,
    ) => Item[]
    const output = run(
      { first: () => items[0], all: () => items },
      (nodeName) => ({ first: () => ({ json: context.nodes?.[nodeName] }) }),
      { toFormat: () => '2026-12-07', toISO: () => '2026-12-07T08:00:00.000+01:00' },
      context.runIndex ?? 0,
    )
    return output[0].json
  }

  return { raw, nodes: workflow.nodes, node, runCode }
}

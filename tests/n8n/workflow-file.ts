/**
 * Loads an exported n8n workflow and runs the JavaScript of its Code nodes,
 * so the rules inside a workflow can be tested without a running n8n.
 */
import { readFileSync } from 'node:fs'

export interface WorkflowNode {
  name: string
  type: string
  /** Place on the canvas: x and y. */
  position: [number, number]
  parameters: {
    jsCode?: string
    queryParameters?: { parameters: { name: string; value: string }[] }
    options?: Record<string, unknown> & { responseCode?: number }
    subject?: string
    text?: string
    /** Webhook: the request it takes and when it answers. */
    httpMethod?: string
    path?: string
    responseMode?: string
    /** Respond to Webhook: what the caller gets back. */
    respondWith?: string
    responseBody?: string
    /** Stop and Error: the message of the failed run. */
    errorMessage?: string
    /** Sticky note: its text. */
    content?: string
  }
  onError?: string
  retryOnFail?: boolean
  maxTries?: number
}

/** Outgoing connections of one node: `main[output]` lists the nodes behind that output. */
type Connections = Record<string, { main: { node: string }[][] }>

interface Workflow {
  nodes: WorkflowNode[]
  connections: Connections
}

interface Item {
  json: Record<string, unknown>
}

/** What the code of a node can read from n8n. */
export interface RunContext {
  /** Items arriving at the node. */
  input: unknown[]
  /**
   * Output of earlier nodes, by node name, for `$('Name').first().json` and
   * `$('Name').all()`. A list stands for several items, an object for one.
   */
  nodes?: Record<string, unknown>
  runIndex?: number
}

export function loadWorkflow(fileName: string) {
  const raw = readFileSync(new URL(`../../n8n/${fileName}`, import.meta.url), 'utf8')
  // The n8n CLI exports a list with one workflow, the editor a single object.
  const parsed = JSON.parse(raw) as Workflow | Workflow[]
  const workflow = Array.isArray(parsed) ? parsed[0] : parsed

  /** Names of the nodes behind one output of a node (0 = success, 1 = error output). */
  function next(name: string, output = 0): string[] {
    return (workflow.connections[name]?.main[output] ?? []).map((target) => target.node)
  }

  function node(name: string): WorkflowNode {
    const found = workflow.nodes.find((candidate) => candidate.name === name)
    if (!found) throw new Error(`node "${name}" not found in ${fileName}`)
    return found
  }

  /** Runs a Code node the way n8n does and returns the json of every output item. */
  function runCodeAll(name: string, context: RunContext): Record<string, unknown>[] {
    const code = node(name).parameters.jsCode
    if (!code) throw new Error(`node "${name}" has no code`)
    const items = context.input.map((json) => ({ json }))
    const itemsOf = (nodeName: string) => {
      const output = context.nodes?.[nodeName]
      return (Array.isArray(output) ? output : [output]).map((json) => ({ json }))
    }
    // The code comes from the checked-in workflow file of this repository, never from user input.
    const run = new Function('$input', '$', '$now', '$runIndex', code) as (
      $input: { first: () => { json: unknown }; all: () => { json: unknown }[] },
      $: (nodeName: string) => { first: () => { json: unknown }; all: () => { json: unknown }[] },
      $now: { toFormat: (format: string) => string; toISO: () => string },
      $runIndex: number,
    ) => Item[]
    const output = run(
      { first: () => items[0], all: () => items },
      (nodeName) => ({ first: () => itemsOf(nodeName)[0], all: () => itemsOf(nodeName) }),
      { toFormat: () => '2026-12-07', toISO: () => '2026-12-07T08:00:00.000+01:00' },
      context.runIndex ?? 0,
    )
    return output.map((item) => item.json)
  }

  /** Runs a Code node the way n8n does and returns the json of its first output item. */
  function runCode(name: string, context: RunContext): Record<string, unknown> {
    return runCodeAll(name, context)[0]
  }

  return { raw, nodes: workflow.nodes, node, next, runCode, runCodeAll }
}

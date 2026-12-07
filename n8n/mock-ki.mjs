// Bewerber-Cockpit (Demo): Test-Server, der die Claude-API nachahmt.
//
// Damit lässt sich der Workflow ohne API-Schlüssel und ohne Kosten testen,
// auch die Fehlerfälle. Kein Teil der Demo selbst.
//
//   Start:  node n8n/mock-ki.mjs [modus]
//   Modi:   ok (Standard) | einmal-ungueltig | ungueltig | ablehnung | fehler
//
// In n8n/.env dazu setzen und n8n neu starten (docker compose up -d):
//   ANTHROPIC_BASE_URL=http://host.docker.internal:8787
import { createServer } from 'node:http'

const PORT = 8787
const modus = process.argv[2] ?? 'ok'
let aufrufe = 0

const bewertung = {
  staerken: ['Examen vorhanden', 'Passende Berufserfahrung'],
  offene_fragen: ['Bereitschaft zum Schichtdienst?'],
  zusammenfassung:
    'Examinierte Pflegefachkraft mit passender Berufserfahrung. Die zwingenden Kriterien der Stelle sind erfüllt.',
  score: 82,
  empfehlung: 'einladen',
}

// Gleiche Form wie eine echte Antwort der Messages API.
const nachricht = (text, stopReason = 'end_turn') => ({
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  model: 'test',
  content: text === null ? [] : [{ type: 'text', text }],
  stop_reason: stopReason,
  usage: { input_tokens: 0, output_tokens: 0 },
})

// Leadflow: ordnet die Arbeitgeber aus der Anfrage nach einfachen Regeln ein.
function leads(anfrage) {
  const liste = /<arbeitgeber>([\s\S]*)<\/arbeitgeber>/.exec(anfrage.messages[0].content)
  return {
    leads: JSON.parse(liste[1]).map(({ nr, name, offene_stellen: stellen }) => {
      const kategorie = /klinik|krankenhaus/i.test(name)
        ? 'krankenhaus'
        : /pflegedienst|ambulant/i.test(name)
          ? 'ambulante_pflege'
          : /pflegezentrum|pflegeheim|senioren|^haus /i.test(name)
            ? 'pflegeheim'
            : 'sonstige'
      return {
        nr,
        kategorie,
        bedarf_score: kategorie === 'sonstige' ? 15 : Math.min(95, 25 + 13 * stellen),
        begruendung: `${stellen} offene Stellen in der Anzeige (Test-KI, feste Regel).`,
      }
    }),
  }
}

function antwort(anfrage) {
  aufrufe += 1
  if (modus === 'ok' && anfrage?.output_config?.format?.schema?.properties?.leads) {
    return [200, nachricht(JSON.stringify(leads(anfrage)))]
  }
  if (modus === 'fehler') return [500, { type: 'error', error: { type: 'api_error', message: 'Testfehler' } }]
  if (modus === 'ablehnung') return [200, nachricht(null, 'refusal')]
  if (modus === 'ungueltig') return [200, nachricht('{"score": 140')]
  if (modus === 'einmal-ungueltig' && aufrufe % 2 === 1) return [200, nachricht('kein JSON')]
  return [200, nachricht(JSON.stringify(bewertung))]
}

createServer((request, response) => {
  let text = ''
  request.on('data', (teil) => (text += teil))
  request.on('end', () => {
    let anfrage = null
    try {
      anfrage = JSON.parse(text)
    } catch {
      // Ohne lesbare Anfrage gilt die Standardantwort.
    }
    const [status, body] = antwort(anfrage)
    console.log(`${request.method} ${request.url} -> ${status} (${modus})`)
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify(body))
  })
}).listen(PORT, () => console.log(`Test-KI läuft auf Port ${PORT}, Modus: ${modus}`))

/** An import file as an AI chat gives it: not checked yet. */
interface File { name?: unknown; person?: unknown; account?: unknown; check?: unknown; transactions: unknown[] }
const isFile = (x: unknown): x is File => typeof x === 'object' && x !== null && Array.isArray((x as File).transactions)

/** The outermost {…} parts of a text, leaving out brackets inside quotes, and whether the last one stops half-way. */
function objects(text: string): { whole: string[]; unfinished: boolean } {
  const out: string[] = []
  let depth = 0, from = 0, quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; continue }
    if (c === '"' && depth) quoted = true
    else if (c === '{') { if (!depth++) from = i }
    else if (c === '}' && depth && !--depth) out.push(text.slice(from, i + 1))
  }
  return { whole: out, unfinished: depth > 0 }
}

/**
 * Finds the import file in an AI chat's answer, with or without words around it. A long statement may come in several parts; they
 * become one file. Throws, in plain words, when there is none or when a part is cut off: half a statement must not look like a whole one.
 */
export function readAnswer(text: string): unknown {
  const clean = text.replace(/^\uFEFF/, '').replace(/\u00A0/g, ' ')
  if (!clean.trim()) throw new Error('There is nothing here yet. Copy the whole answer from the AI chat and paste it.')
  // Look inside the code blocks when there are any: the words around them may have brackets of their own.
  const blocks = [...clean.matchAll(/```[a-z]*\n([\s\S]*?)(?:```|$)/gi)].map(m => m[1]).filter(b => b.includes('{'))
  const found = (blocks.length ? blocks : [clean]).map(objects)
  const files: File[] = []
  for (const part of found.flatMap(f => f.whole)) { try { const x = JSON.parse(part); if (isFile(x)) files.push(x) } catch { /* words, or damaged: counted below */ } }
  const begun = clean.match(/"transactions"\s*:/g)?.length ?? 0
  const half = found.some(f => f.unfinished) && /"(name|person|account|date|amount)"\s*:/.test(clean)
  if (begun > files.length || half) throw new Error('The answer is cut off or damaged. Ask the AI: “Send it again in parts of at most 100 rows, each a complete code block.” Then paste all the parts together.')
  if (!files.length) throw new Error('No transactions were found in this text. Copy the whole answer of the AI chat, with its code block.')
  if (files.length === 1) return files[0]
  const [first] = files, checks = files.map(f => f.check).filter(Boolean)
  // A row without a person or account takes the one of its own part.
  const own = (f: File) => f.transactions.map(r => typeof r === 'object' && r ? { ...(f.person !== undefined && { person: f.person }), ...(f.account !== undefined && { account: f.account }), ...r } : r)
  return { name: first.name, person: first.person, account: first.account, ...(checks.length && { check: checks.at(-1) }), transactions: files.flatMap(own) }
}

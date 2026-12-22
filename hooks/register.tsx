import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Borrada, Nota } from '../types'

const PANE = 'notas'
const UNDO_MS = 8000
// Kept with the conversation: a resume or fork brings them back, nothing else sees them.
const notes = atom({ plugin: 'notas', key: 'list' } as const, [], { shape: 'list-1' })
// The last note removed, so the pane can offer it back for a few seconds.
const removed = atom({ plugin: 'notas', key: 'removed' } as const, null, { shape: 'removed-1' })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'n', description: 'Apunta una nota: /n texto (sin texto, abre las notas)' })
    void $.ui.open({ id: PANE, title: 'Notas' })
    return next(e)
  })

  // "/n algo" becomes a note; the model reads it only if the person sends it from the pane.
  // Awaited inside the command, so the open counts as the person's own ask: it
  // reopens a pane they closed by hand.
  on('command.run', { command: 'n' }, async ($, e) => {
    const opened = await $.ui.open({ id: PANE, title: 'Notas' })
    const unseen = opened.isPlaced ? '' : ` (el panel no se ha podido abrir: ${opened.reason})`
    const text = e.args.trim()
    if (text === '') return { text: (opened.isPlaced ? 'Notas abiertas.' : 'Notas') + unseen, isTextDisplayOnly: true }
    const note: Nota = { id: crypto.randomUUID(), text }
    await update($, notes, list => [...list, note], { lasts: 'transcript' })
    return { text: 'Apuntado.' + unseen, isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, notes)
    const gone = await read($, removed)

    const remove = async (n: Nota) => {
      const index = list.findIndex(x => x.id === n.id)
      await update($, notes, l => l.filter(x => x.id !== n.id), { lasts: 'transcript' })
      await update($, removed, () => ({ note: n, index }))
      $.clock.after(UNDO_MS, () => void update($, removed, r => (r?.note.id === n.id ? null : r)))
    }
    const putBack = (r: Borrada) =>
      update($, notes, l => (l.some(x => x.id === r.note.id) ? l : [...l.slice(0, r.index), r.note, ...l.slice(r.index)]), { lasts: 'transcript' })
    const restore = async (r: Borrada) => {
      await putBack(r)
      await update($, removed, () => null)
    }
    // 'now' enters the running turn at its next step; 'queue' waits for it to end. Idle, both start a turn.
    // The note leaves at once, so it cannot be sent twice, and comes back if the prompt did not enter.
    const send = async (n: Nota, when: 'now' | 'queue') => {
      const index = list.findIndex(x => x.id === n.id)
      const entered = $.prompt
        .submit(when === 'now'
          ? { text: n.text, asUser: true, wait: false }
          : { text: n.text, asUser: true, consent: 'Dejar en cola' })
        .then(res => res.drop === undefined, () => false)
      await update($, notes, l => l.filter(x => x.id !== n.id), { lasts: 'transcript' })
      if (await entered) return
      await putBack({ note: n, index })
      $.ui.toast('No se ha podido enviar la nota.')
    }

    const undo = gone && (
      <Box flexDirection="row" gap={1} alignItems="center">
        <Text dimColor>Nota borrada.</Text>
        <Button key="recuperar" onPress={() => void restore(gone)}>Recuperar</Button>
      </Box>
    )
    if (list.length === 0) return (
      <Box flexDirection="column" gap={1}>
        <Text dimColor>Escribe /n y tu nota en el chat.</Text>
        {undo}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1}>
        {list.map(n => (
          <Box key={n.id} flexDirection="column" gap={1} backgroundColor="#FFF1A8" paddingX={1} paddingY={1}>
            {/* Plain Text, not a Button's label: a label stays on one line on the desktop. */}
            <Text color="#3B3200" wrap="wrap">{n.text}</Text>
            {/* Their own dark color: the theme's text color vanishes on the yellow card. */}
            <Box flexDirection="row" flexWrap="wrap" columnGap={2} justifyContent="flex-end">
              <Button key={`enviar:${n.id}`} plain label="Enviar" onPress={() => void send(n, 'now')}>
                <Text color="#7A6A1F" hover={{ underline: true }}>Enviar</Text>
              </Button>
              <Button key={`cola:${n.id}`} plain label="Dejar en cola" onPress={() => void send(n, 'queue')}>
                <Text color="#7A6A1F" hover={{ underline: true }}>Dejar en cola</Text>
              </Button>
              <Button
                key={`copiar:${n.id}`}
                plain
                label="Copiar"
                onPress={press =>
                  void $.ui.copy({ text: n.text, surface: press.surface }).then(r =>
                    $.ui.toast(r.isCopied ? 'Copiada.' : 'No se ha podido copiar.'),
                  )
                }
              >
                <Text color="#7A6A1F" hover={{ underline: true }}>Copiar</Text>
              </Button>
              <Button key={`borrar:${n.id}`} plain label="Borrar" onPress={() => void remove(n)}>
                <Text color="#7A6A1F" hover={{ underline: true }}>Borrar</Text>
              </Button>
            </Box>
          </Box>
        ))}
        {undo}
      </Box>
    )
  })
}

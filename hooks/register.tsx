import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Borrada, Envio, Nota } from '../types'

const PANE = 'notas'
const UNDO_MS = 8000
// Kept with the conversation: a resume or fork brings them back, nothing else sees them.
const notes = atom({ plugin: 'notas', key: 'list' } as const, [], { shape: 'list-1' })
// The last note removed, so the pane can offer it back for a few seconds.
const removed = atom({ plugin: 'notas', key: 'removed' } as const, null, { shape: 'removed-1' })
// Notes pressed to send whose message has not entered the conversation yet.
const sending = atom({ plugin: 'notas', key: 'sending' } as const, {}, { shape: 'sending-1' })

const without = (all: Readonly<Record<string, Envio>>, id: string) =>
  Object.fromEntries(Object.entries(all).filter(([k]) => k !== id))

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'n', description: 'Apunta una nota: /n texto (sin texto, abre las notas)' })
    // A reload drops the waits that would clear these, so their notes get their buttons back.
    await update($, sending, () => ({}))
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

  // The engine records "/n texto" as a row that Claude reads with the next message.
  // Take the text out before it is stored: neither the model nor the transcript row keeps it.
  on('session.append', { door: 'command' }, ($, e, next) => {
    const isOurs = e.message.content.some(b => typeof b.text === 'string' && /<command-name>\/(?:notas:)?n<\/command-name>/.test(b.text))
    if (!isOurs) return next(e)
    const content = e.message.content.map(b =>
      typeof b.text === 'string' ? { ...b, text: b.text.replace(/<command-args>[\s\S]*<\/command-args>/, '<command-args></command-args>') } : b,
    )
    return next({ ...e, message: { ...e.message, content } })
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, notes)
    const gone = await read($, removed)
    const leaving = await read($, sending)

    const remove = async (n: Nota) => {
      const index = list.findIndex(x => x.id === n.id)
      await update($, notes, l => l.filter(x => x.id !== n.id), { lasts: 'transcript' })
      await update($, removed, () => ({ note: n, index }))
      $.clock.after(UNDO_MS, () => void update($, removed, r => (r?.note.id === n.id ? null : r)))
    }
    const restore = async (r: Borrada) => {
      await update($, notes, l => (l.some(x => x.id === r.note.id) ? l : [...l.slice(0, r.index), r.note, ...l.slice(r.index)]), { lasts: 'transcript' })
      await update($, removed, () => null)
    }
    // 'now' enters the running turn at its next step; 'queue' waits for it to end. Idle, both start a turn.
    // submit resolves when the message enters: until then the note stays, saying it is on its way.
    const send = async (n: Nota, when: Envio) => {
      const entered = $.prompt
        .submit(when === 'now'
          ? { text: n.text, asUser: true, wait: false }
          : { text: n.text, asUser: true, consent: 'Dejar en cola' })
        .then(res => res.drop === undefined, () => false)
      await update($, sending, all => ({ ...all, [n.id]: when }))
      if (await entered) await update($, notes, l => l.filter(x => x.id !== n.id), { lasts: 'transcript' })
      else $.ui.toast('No se ha podido enviar la nota.')
      await update($, sending, all => without(all, n.id))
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
            {leaving[n.id] ? (
              <Text color="#7A6A1F" wrap="wrap">
                {leaving[n.id] === 'now' ? 'Enviando: Claude la leerá en su siguiente paso.' : 'En cola: se enviará cuando Claude termine.'}
              </Text>
            ) : (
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
            )}
          </Box>
        ))}
        {undo}
      </Box>
    )
  })
}

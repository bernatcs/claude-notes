import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Nota } from '../types'

const PANE = 'notas'
// Kept with the conversation: a resume or fork brings them back, nothing else sees them.
const notes = atom({ plugin: 'notas', key: 'list' } as const, [], { shape: 'list-1' })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'n', description: 'Apunta una nota: /n texto (sin texto, abre las notas)' })
    void $.ui.open({ id: PANE, title: 'Notas' })
    return next(e)
  })

  // "/n algo" becomes a note; the model never reads it.
  on('command.run', { command: 'n' }, async ($, e) => {
    void $.ui.open({ id: PANE, title: 'Notas' })
    const text = e.args.trim()
    if (text === '') return { text: 'Notas abiertas.', isTextDisplayOnly: true }
    const note: Nota = { id: crypto.randomUUID(), text }
    await update($, notes, list => [...list, note], { lasts: 'transcript' })
    return { text: 'Apuntado.', isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, notes)
    if (list.length === 0) return <Text dimColor>Escribe /n y tu nota en el chat.</Text>

    return (
      <Box flexDirection="column" gap={1}>
        {list.map(n => (
          <Box key={n.id} backgroundColor="#FFF1A8" paddingX={1} paddingY={1}>
            <Button
              key={n.id}
              plain
              onPress={() => void update($, notes, l => l.filter(x => x.id !== n.id), { lasts: 'transcript' })}
            >
              <Text color="#3B3200" hover={{ strikethrough: true }}>{n.text}</Text>
            </Button>
          </Box>
        ))}
      </Box>
    )
  })
}

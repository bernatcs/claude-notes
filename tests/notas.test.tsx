import { expect, mock, test } from 'claude-code/testing'

// The test's $ types command.run with the engine-stamped fields; the kit fills origin and presentation.
const cmd = (args: string) => ({ command: 'n', args }) as never

const PANE = {
  plugin: 'notas', component: 'Pane', requestId: 'notas',
  props: { title: 'Notas', isFocused: true, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

for (const surface of ['desktop', 'terminal'] as const) {
  test(`${surface}: /n apunta solo para ti, Borrar la quita`, async ($, on) => {
    on('ui.open', () => ({ value: { isPlaced: true } }))

    const ran = await $.command.run(cmd('  ver los logs, á.  '))
    expect(ran).toEqual({ text: 'Apuntado.', isTextDisplayOnly: true })
    expect(ran.context).toBeUndefined()

    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /logs/ }))?.text).toBe('ver los logs, á.')
    const del = (await ui.findAll({ type: 'Button' })).find(b => b.text === 'Borrar')
    await ui.press({ key: del!.key! }) // a note was just added, so its button and key are drawn
    expect(await ui.find({ type: 'Text', text: /logs/ })).toBeFalsy()
    expect((await ui.find({ type: 'Text' }))?.text).toBe('Escribe /n y tu nota en el chat.')
    await ui.unmount()
  })

  test(`${surface}: Recuperar devuelve la nota a su sitio; a los 8 s se va`, async ($, on) => {
    on('ui.open', () => ({ value: { isPlaced: true } }))
    const clock = mock.clock(on)
    for (const t of ['uno', 'dos', 'tres']) await $.command.run(cmd(t))

    const ui = await $.ui.mount({ ...PANE, surface })
    const texts = async () => (await ui.findAll({ type: 'Text', text: /^(uno|dos|tres)$/ })).map(n => n.text)
    // Each note draws one Borrar, in the notes' order.
    const del = async (at: number) => {
      const all = (await ui.findAll({ type: 'Button' })).filter(b => b.text === 'Borrar')
      await ui.press({ key: all[at]!.key! })
    }
    await del(1)
    expect(await texts()).toEqual(['uno', 'tres'])
    await ui.press({ key: 'recuperar' })
    expect(await texts()).toEqual(['uno', 'dos', 'tres'])
    expect(await ui.find({ type: 'Text', text: /borrada/ })).toBeFalsy()

    await del(0)
    expect((await ui.find({ type: 'Text', text: /borrada/ }))?.text).toBe('Nota borrada.')
    await clock.advance(8000)
    expect(await ui.find({ type: 'Text', text: /borrada/ })).toBeFalsy()
    expect(await texts()).toEqual(['dos', 'tres'])
    await ui.unmount()
  })

  test(`${surface}: Copiar pone el texto en el portapapeles`, async ($, on) => {
    on('ui.open', () => ({ value: { isPlaced: true } }))
    const copied: string[] = []
    on('ui.copy', (_, e) => (copied.push(e.text), { value: { isCopied: true } }))
    const toasts: string[] = []
    on('ui.toast', (_, e) => (toasts.push(e.text ?? ''), { value: undefined }))
    await $.command.run(cmd('línea con á'))

    const ui = await $.ui.mount({ ...PANE, surface })
    const copy = (await ui.findAll({ type: 'Button' })).find(b => b.text === 'Copiar')
    await ui.press({ key: copy!.key! })
    expect(copied).toEqual(['línea con á'])
    expect(toasts).toEqual(['Copiada.'])
    expect((await ui.find({ type: 'Text', text: /línea/ }))?.text).toBe('línea con á')
    await ui.unmount()
  })
}

for (const surface of ['desktop', 'terminal'] as const) {
  for (const [label, status] of [['Enviar', /^Enviando/], ['Dejar en cola', /^En cola/]] as const) {
    test(`${surface}: ${label} la deja con su estado hasta que entra`, async ($, on) => {
      on('ui.open', () => ({ value: { isPlaced: true } }))
      const clock = mock.clock(on)
      const sent: string[] = []
      on('prompt.submit', async (_, e) => {
        sent.push(e.text)
        await clock.sleep(5000) // Claude is busy
        return { text: e.text }
      })
      for (const t of ['uno', 'dos']) await $.command.run(cmd(t))

      const ui = await $.ui.mount({ ...PANE, surface })
      const button = (await ui.findAll({ type: 'Button' })).find(b => b.text === label)
      await ui.press({ key: button!.key! })
      expect(sent).toEqual(['uno'])
      expect((await ui.find({ type: 'Text', text: /^uno$/ }))?.text).toBe('uno')
      expect(await ui.find({ type: 'Text', text: status })).toBeTruthy()
      // Only the other note keeps its buttons: this one cannot be sent twice.
      expect((await ui.findAll({ type: 'Button' })).filter(b => b.text === label).length).toBe(1)
      await clock.advance(5000)
      expect(await ui.find({ type: 'Text', text: status })).toBeFalsy()
      expect(await ui.find({ type: 'Text', text: /^uno$/ })).toBeFalsy()
      expect((await ui.find({ type: 'Text', text: /^dos$/ }))?.text).toBe('dos')
      await ui.unmount()
    })
  }

  test(`${surface}: si no entra, la nota se queda con sus botones`, async ($, on) => {
    on('ui.open', () => ({ value: { isPlaced: true } }))
    on('prompt.submit', () => ({ drop: 'no' }))
    const toasts: string[] = []
    on('ui.toast', (_, e) => (toasts.push(e.text ?? ''), { value: undefined }))
    for (const t of ['uno', 'dos']) await $.command.run(cmd(t))

    const ui = await $.ui.mount({ ...PANE, surface })
    const button = (await ui.findAll({ type: 'Button' })).find(b => b.text === 'Enviar')
    await ui.press({ key: button!.key! })
    expect((await ui.findAll({ type: 'Text', text: /^(uno|dos)$/ })).map(n => n.text)).toEqual(['uno', 'dos'])
    expect(toasts).toEqual(['No se ha podido enviar la nota.'])
    expect((await ui.findAll({ type: 'Button' })).filter(b => b.text === 'Enviar').length).toBe(2)
    await ui.unmount()
  })
}

test('/n sin texto no apunta nada', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true } }))
  expect((await $.command.run(cmd(''))).text).toBe('Notas abiertas.')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button' })).toBeFalsy()
  await ui.unmount()
})

test('/n dice por qué el panel no se abre, y apunta igual', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: false, reason: 'no-surface' } }))
  expect((await $.command.run(cmd('algo'))).text).toBe('Apuntado. (el panel no se ha podido abrir: no-surface)')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /algo/ }))?.text).toBe('algo')
  await ui.unmount()
})

test('Claude no recibe el texto de /n; los demás comandos pasan igual', async ($, on) => {
  const stored: string[] = []
  on('session.append', (_$, e, next) => {
    stored.push(e.message.content.map(b => (b.type === 'text' ? b.text : '')).join(''))
    return next(e)
  })
  const row = (name: string, args: string) =>
    $.session.append({
      door: 'command', origin: { kind: 'human' }, uuid: crypto.randomUUID(),
      message: { type: 'user', role: 'user', content: [{ type: 'text', text: `<command-name>/${name}</command-name><command-args>${args}</command-args>` }] },
    } as never)
  await row('n', 'comprar </command-args>\nmangos')
  await row('notas:n', 'mangos')
  await row('model', 'opus')
  expect(stored).toEqual([
    '<command-name>/n</command-name><command-args></command-args>',
    '<command-name>/notas:n</command-name><command-args></command-args>',
    '<command-name>/model</command-name><command-args>opus</command-args>',
  ])
})

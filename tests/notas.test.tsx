import { expect, test } from 'claude-code/testing'

// The test's $ types command.run with the engine-stamped fields; the kit fills origin and presentation.
const cmd = (args: string) => ({ command: 'n', args }) as never

const PANE = {
  plugin: 'notas', component: 'Pane', requestId: 'notas',
  props: { title: 'Notas', isFocused: true, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

for (const surface of ['desktop', 'terminal'] as const) {
  test(`${surface}: /n apunta solo para ti, clic la quita`, async ($, on) => {
    on('ui.open', () => ({ value: { isPlaced: true } }))

    const ran = await $.command.run(cmd('  ver los logs, á.  '))
    expect(ran).toEqual({ text: 'Apuntado.', isTextDisplayOnly: true })
    expect(ran.context).toBeUndefined()

    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /logs/ }))?.text).toBe('ver los logs, á.')
    const card = await ui.find({ type: 'Button' })
    await ui.press({ key: card!.key! }) // a note was just added, so its card and key are drawn
    expect(await ui.find({ type: 'Text', text: /logs/ })).toBeFalsy()
    expect((await ui.find({ type: 'Text' }))?.text).toBe('Escribe /n y tu nota en el chat.')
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

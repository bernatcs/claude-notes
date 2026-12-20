export type Nota = { id: string; text: string }
// The last note removed and where it stood, to put it back.
export type Borrada = { note: Nota; index: number }

declare module 'claude-code' {
  interface PluginState {
    notas: { list: Shaped<Nota[]>; removed: Shaped<Borrada | null> }
  }
}

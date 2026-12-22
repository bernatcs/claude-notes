export type Nota = { id: string; text: string }
// The last note removed and where it stood, to put it back.
export type Borrada = { note: Nota; index: number }
// How a note on its way was sent: into the running turn, or after it.
export type Envio = 'now' | 'queue'

declare module 'claude-code' {
  interface PluginState {
    notas: { list: Shaped<Nota[]>; removed: Shaped<Borrada | null>; sending: Shaped<Record<string, Envio>> }
  }
}

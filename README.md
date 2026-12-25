# claude-notes

Sticky notes for Claude Code: jot down what you want to do next in a conversation, and send each note to Claude when you are ready.

- `/n buy milk` adds a yellow note to the **Notas** pane beside the chat. Its text is kept out of the conversation: Claude only sees that `/n` was run, and reads the note only if you send it. It does not stop a running task.
- `/n` alone opens the pane, also after you closed it.
- Long notes wrap onto more lines.
- Notes belong to each conversation: resume it and they are still there. Nothing is synced anywhere.

Each note has four buttons:

| Button | What it does |
| --- | --- |
| **Enviar** (send) | Sends the note to the conversation as your message. A running task reads it at its next step. |
| **Dejar en cola** (queue) | Sends it once the running task ends. |
| **Copiar** (copy) | Copies its text. |
| **Borrar** (delete) | Removes it. **Recuperar** (undo), below the notes, brings it back for 8 seconds. |

A note you send stays in the pane, saying it is on its way, until the message goes in. If it could not be sent, it gets its buttons back.

The interface is in Spanish.

## Install

At the prompt of a terminal session:

```
/plugin install notas --marketplace bernatcs/claude-notes
```

Answer `y` to add the marketplace, then pick a scope (user scope makes it available in every session).

From a shell:

```
claude plugin install notas --marketplace bernatcs/claude-notes
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `bernatcs/claude-notes`, then Add plugin.

## Update

```
claude plugin marketplace update claude-notes
claude plugin update notas@claude-notes
```

Then start a new session.

## License

MIT

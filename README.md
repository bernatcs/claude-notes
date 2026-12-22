# claude-notes

Sticky notes for Claude Code: jot down what you want to do next in a conversation without sending it to Claude.

- `/n buy milk` adds a yellow note to the **Notas** pane beside the chat. Claude does not read it unless you send it, and it does not stop a running task.
- `/n` alone opens the pane.
- **Enviar** sends a note to the conversation as your message: a running task reads it at its next step. **Dejar en cola** waits for the task to end. Either way the note leaves the pane.
- **Copiar** under a note copies its text.
- **Borrar** removes it. For 8 seconds **Recuperar**, below the notes, brings it back.
- Notes belong to each conversation: resume it and they are still there. Nothing is synced anywhere.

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

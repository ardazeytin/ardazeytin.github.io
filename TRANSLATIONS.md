# English and Turkish

English is the site: it lives at `/` and is always the default. Turkish is an optional copy at `/tr/`, reached with the TR link in the menu. Nobody is sent there automatically.

**You can work in English only.** Anything without a Turkish text shows its English text on the Turkish pages. A missing or old translation never stops a build; the build prints a line that starts with `[Turkish]`.

| What you change | Where | Turkish |
|---|---|---|
| A project page | `src/content/projects/ID.mdx` | `src/content/tr/ID.mdx`, texts only. Pictures, dates and links come from the English file. |
| Jobs, archive, quotes | `src/data/` | The `tr` field beside each text. Optional. |
| Menus, buttons, headings | `t('Work', 'Projeler')` in the page itself | The second text. Leave it out to show English. |

- **New project:** add the English file. The Turkish file can follow later.
- **Changed English text:** update the Turkish file, then run `npm run translations -- done ID`.
- **What is out of date?** `npm run translations`
- **Sharing pictures:** after changing a title, line or role, run `npm run build`, `npm run cards` and `npm run build` again.

import { Dialog } from './Dialog';

type Shortcut = { keys: string[]; action: string };

/** Shortcuts by where they work, so the list says what each tab really does. */
const GROUPS: { title: string; items: Shortcut[] }[] = [
  {
    title: 'Everywhere',
    items: [
      { keys: ['Ctrl', '1…9'], action: 'Tabs: YouTube, Links, Git, Wikipedia, RSS, Movies, TV Shows, Books, Games' },
      { keys: ['Ctrl', '0'], action: 'Songs tab' },
      { keys: ['/'], action: 'Search' },
      { keys: ['Esc'], action: 'Close a dialog or drawer' },
      { keys: ['?'], action: 'This list' },
    ],
  },
  {
    title: 'YouTube, Links, Git and Wikipedia',
    items: [
      { keys: ['Ctrl', 'L'], action: 'Paste a link (focus the add box)' },
      { keys: ['Ctrl', 'Shift', 'N'], action: 'Add many links' },
      { keys: ['Ctrl', 'F'], action: 'Search' },
      { keys: ['Ctrl', 'I'], action: 'Import' },
      { keys: ['Ctrl', 'E'], action: 'Export' },
      { keys: ['Ctrl', ','], action: 'Settings' },
      { keys: ['Ctrl', 'M'], action: 'Manage categories and tags' },
      { keys: ['Ctrl', 'Shift', 'F'], action: 'Show or hide filters' },
      { keys: ['Ctrl', 'D'], action: 'Light / dark mode' },
      { keys: ['Ctrl', 'Shift', 'C'], action: 'Comfortable / compact cards' },
      { keys: ['Ctrl', 'A'], action: 'Select everything shown' },
      { keys: ['Delete'], action: 'Delete the selection (with Undo)' },
      { keys: ['Esc'], action: 'Clear the search or selection' },
      { keys: ['Ctrl', 'H'], action: 'Library / History (YouTube)' },
      { keys: ['Ctrl', 'Shift', 'T'], action: 'Cards / table (Links)' },
      { keys: ['Ctrl', 'Shift', 'G'], action: 'Group by site on or off (Links)' },
      { keys: ['Ctrl', 'G'], action: 'Group the selected links (Links)' },
    ],
  },
  {
    title: 'RSS',
    items: [
      { keys: ['J', 'K'], action: 'Next / previous article' },
      { keys: ['Enter'], action: 'Open the article (also O)' },
      { keys: ['M'], action: 'Mark read / unread' },
      { keys: ['S'], action: 'Star' },
      { keys: ['L'], action: 'Read later' },
      { keys: ['V'], action: 'Open the article in your browser' },
      { keys: ['N'], action: 'Notes and highlights for the open article' },
      { keys: ['R'], action: 'Refresh feeds' },
    ],
  },
];

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Keyboard shortcuts" variant="wide" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Done</button>}>
      <div className="dialog-body shortcuts-body">
        {GROUPS.map((g) => (
          <section key={g.title} className="shortcut-group">
            <h3>{g.title}</h3>
            <table className="shortcuts">
              <tbody>
                {g.items.map((s) => (
                  <tr key={s.keys.join('+') + s.action}>
                    <td>{s.keys.map((k, i) => <span key={k}>{i > 0 && '+'}<kbd>{k}</kbd></span>)}</td>
                    <td>{s.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

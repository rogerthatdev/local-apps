import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Focus & Layout',
    items: [
      { keys: '⌘ ⇧ F', label: 'Toggle Zen Focus Mode' },
      { keys: '⌘ \\', label: 'Toggle Posts Sidebar' },
      { keys: '⌘ ;', label: 'Toggle Post Metadata Inspector' },
      { keys: '⌘ ⇧ E', label: 'Toggle Focus Paragraph / Sentence Dimming' },
      { keys: '⌥ ⌘ T', label: 'Toggle Typewriter Scrolling' },
      { keys: '⌥ ⌘ 1 / 2 / 3', label: 'Switch Write / Split / Preview view' },
    ],
  },
  {
    title: 'Posts & Navigation',
    items: [
      { keys: '⌥ ⌘ N', label: 'New Markdown Post' },
      { keys: '⌘ J', label: 'Quick Switcher (jump to post)' },
      { keys: '⌘ S', label: 'Save to disk immediately' },
      { keys: '⌘ /', label: 'Show Keyboard Shortcuts' },
      { keys: 'Esc', label: 'Exit Focus Mode / close panels' },
    ],
  },
  {
    title: 'Markdown Formatting',
    items: [
      { keys: '⌘ B', label: 'Bold (**text**)' },
      { keys: '⌘ I', label: 'Italic (*text*)' },
      { keys: '⌘ K', label: 'Insert Link ([text](url))' },
      { keys: '⌘ E', label: 'Inline Code (`code`)' },
      { keys: '⌘ ⇧ K', label: 'Strikethrough (~~text~~)' },
      { keys: '⌘ F', label: 'Find & Replace in document' },
    ],
  },
];

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
      >
        <div className="modal-header">
          <div>
            <h2>Keyboard Shortcuts</h2>
            <p className="modal-subtitle">
              Tuned for macOS browsers without colliding with tabs or windows.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="shortcuts-grid">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="shortcut-group">
              <h3>{group.title}</h3>
              <dl className="shortcut-list">
                {group.items.map((item) => (
                  <div key={item.keys} className="shortcut-row">
                    <dt>{item.label}</dt>
                    <dd>
                      <kbd>{item.keys}</kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

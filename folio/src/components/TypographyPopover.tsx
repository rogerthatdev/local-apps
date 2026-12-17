import { useEffect, useRef } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type {
  EditorPreferences,
  FocusGranularity,
  FontFamily,
  FontSize,
  MeasureWidth,
  ThemeMode,
} from '../../shared/types';

interface TypographyPopoverProps {
  prefs: EditorPreferences;
  onUpdatePrefs: (patch: Partial<EditorPreferences>) => void;
  onClose: () => void;
}

export function TypographyPopover({
  prefs,
  onUpdatePrefs,
  onClose,
}: TypographyPopoverProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="popover-card" role="dialog" aria-label="Appearance and Focus Settings">
      <div className="popover-group">
        <span className="popover-label">Appearance</span>
        <div className="seg-control">
          {(
            [
              { id: 'light', label: 'Paper', Icon: Sun },
              { id: 'dark', label: 'Ink', Icon: Moon },
              { id: 'system', label: 'Auto', Icon: Monitor },
            ] as { id: ThemeMode; label: string; Icon: typeof Sun }[]
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`seg-btn ${prefs.theme === id ? 'is-active' : ''}`}
              onClick={() => onUpdatePrefs({ theme: id })}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="popover-group">
        <span className="popover-label">Typeface</span>
        <div className="seg-control">
          {(
            [
              { id: 'serif', label: 'Serif', cls: 'font-preview-serif' },
              { id: 'sans', label: 'Sans', cls: 'font-preview-sans' },
              { id: 'mono', label: 'Mono', cls: 'font-preview-mono' },
            ] as { id: FontFamily; label: string; cls: string }[]
          ).map(({ id, label, cls }) => (
            <button
              key={id}
              type="button"
              className={`seg-btn ${cls} ${prefs.fontFamily === id ? 'is-active' : ''}`}
              onClick={() => onUpdatePrefs({ fontFamily: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="popover-row-2">
        <div className="popover-group">
          <span className="popover-label">Size</span>
          <div className="seg-control">
            {(
              [
                { id: 'sm', label: 'S' },
                { id: 'md', label: 'M' },
                { id: 'lg', label: 'L' },
              ] as { id: FontSize; label: string }[]
            ).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`seg-btn ${prefs.fontSize === id ? 'is-active' : ''}`}
                onClick={() => onUpdatePrefs({ fontSize: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="popover-group">
          <span className="popover-label">Measure</span>
          <div className="seg-control">
            {(
              [
                { id: 'narrow', label: 'Narrow' },
                { id: 'medium', label: 'Std' },
                { id: 'wide', label: 'Wide' },
              ] as { id: MeasureWidth; label: string }[]
            ).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`seg-btn ${prefs.measure === id ? 'is-active' : ''}`}
                onClick={() => onUpdatePrefs({ measure: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="popover-divider" />

      <div className="popover-group">
        <div className="toggle-row">
          <div>
            <span className="toggle-title">Focus Dimming</span>
            <span className="toggle-hint">Mute surrounding text (⌘⇧E)</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.focusDimming}
            className={`switch-btn ${prefs.focusDimming ? 'is-on' : ''}`}
            onClick={() => onUpdatePrefs({ focusDimming: !prefs.focusDimming })}
          >
            <span className="switch-thumb" />
          </button>
        </div>

        {prefs.focusDimming && (
          <div className="seg-control seg-control--compact">
            {(['paragraph', 'sentence'] as FocusGranularity[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`seg-btn ${prefs.focusGranularity === mode ? 'is-active' : ''}`}
                onClick={() => onUpdatePrefs({ focusGranularity: mode })}
              >
                {mode === 'paragraph' ? 'Paragraph' : 'Sentence'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="popover-group">
        <div className="toggle-row">
          <div>
            <span className="toggle-title">Typewriter Scroll</span>
            <span className="toggle-hint">Keep active line centered (⌥⌘T)</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.typewriterMode}
            className={`switch-btn ${prefs.typewriterMode ? 'is-on' : ''}`}
            onClick={() => onUpdatePrefs({ typewriterMode: !prefs.typewriterMode })}
          >
            <span className="switch-thumb" />
          </button>
        </div>
      </div>

      <div className="popover-group">
        <div className="field-label-row">
          <span className="popover-label">Word Goal</span>
          <span className="toggle-hint">{prefs.wordGoal > 0 ? `${prefs.wordGoal} words` : 'Off'}</span>
        </div>
        <div className="seg-control seg-control--compact">
          {[0, 500, 1000, 1500, 2000].map((goal) => (
            <button
              key={goal}
              type="button"
              className={`seg-btn ${prefs.wordGoal === goal ? 'is-active' : ''}`}
              onClick={() => onUpdatePrefs({ wordGoal: goal })}
            >
              {goal === 0 ? 'Off' : goal}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

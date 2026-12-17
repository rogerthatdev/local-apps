import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  Compartment,
  EditorSelection,
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Extension,
} from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  placeholder,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import type { FocusGranularity } from '../../shared/types';

export interface FocusEditorHandle {
  focus: () => void;
  focusEnd: () => void;
  insertMarkdown: (snippet: string) => void;
  applyFormat: (kind: 'bold' | 'italic' | 'code' | 'strike' | 'link' | 'quote' | 'h2') => void;
}

interface FocusEditorProps {
  docKey: string;
  value: string;
  onChange: (nextValue: string) => void;
  onTypingActivity?: () => void;
  onUploadImage?: (file: File) => Promise<{ alt: string; relativePath: string } | null>;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  focusDimming: boolean;
  focusGranularity: FocusGranularity;
  typewriterMode: boolean;
}

const editorialHighlightStyle = HighlightStyle.define([
  {
    tag: tags.heading1,
    fontSize: '1.75em',
    fontWeight: '600',
    lineHeight: '1.3',
    letterSpacing: '-0.02em',
    color: 'var(--ink-strong)',
  },
  {
    tag: tags.heading2,
    fontSize: '1.4em',
    fontWeight: '600',
    lineHeight: '1.36',
    letterSpacing: '-0.015em',
    color: 'var(--ink-strong)',
  },
  {
    tag: tags.heading3,
    fontSize: '1.18em',
    fontWeight: '600',
    lineHeight: '1.42',
    color: 'var(--ink-strong)',
  },
  {
    tag: [tags.heading4, tags.heading5, tags.heading6],
    fontSize: '1.05em',
    fontWeight: '600',
    color: 'var(--ink-secondary)',
  },
  {
    tag: [tags.processingInstruction, tags.meta, tags.contentSeparator],
    color: 'var(--ink-syntax)',
    fontWeight: '400',
  },
  {
    tag: tags.strong,
    fontWeight: '650',
    color: 'var(--ink-strong)',
  },
  {
    tag: tags.emphasis,
    fontStyle: 'italic',
  },
  {
    tag: tags.strikethrough,
    textDecoration: 'line-through',
    color: 'var(--ink-secondary)',
  },
  {
    tag: tags.quote,
    color: 'var(--ink-quote)',
    fontStyle: 'italic',
  },
  {
    tag: tags.link,
    color: 'var(--accent)',
    textDecoration: 'underline',
    textDecorationColor: 'var(--accent-underline)',
    textUnderlineOffset: '3px',
  },
  {
    tag: tags.url,
    color: 'var(--ink-syntax)',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.88em',
  },
  {
    tag: tags.monospace,
    fontFamily: 'var(--font-mono)',
    fontSize: '0.87em',
    color: 'var(--code-inline-ink)',
  },
  {
    tag: tags.keyword,
    color: 'var(--syntax-keyword)',
  },
  {
    tag: tags.string,
    color: 'var(--syntax-string)',
  },
  {
    tag: tags.comment,
    color: 'var(--ink-syntax)',
    fontStyle: 'italic',
  },
  {
    tag: tags.number,
    color: 'var(--syntax-number)',
  },
  {
    tag: [tags.variableName, tags.propertyName],
    color: 'var(--ink-primary)',
  },
  {
    tag: tags.function(tags.variableName),
    color: 'var(--syntax-fn)',
  },
]);

const editorialBaseTheme = EditorView.theme({
  '&': {
    backgroundColor: 'transparent',
    color: 'var(--ink-primary)',
    fontFamily: 'var(--editor-font)',
    fontSize: 'var(--editor-font-size)',
    lineHeight: 'var(--editor-line-height)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: 'inherit',
    lineHeight: 'inherit',
    overflow: 'visible',
  },
  '.cm-content': {
    padding: '0',
    caretColor: 'var(--accent)',
    minHeight: '55vh',
  },
  '.cm-line': {
    padding: '0',
    position: 'relative',
    transition: 'opacity 180ms ease',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--accent)',
    borderLeftWidth: '2px',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--selection-bg)',
  },
  '.cm-selectionMatch': {
    backgroundColor: 'var(--selection-match-bg)',
    borderRadius: '2px',
  },
  '.cm-placeholder': {
    color: 'var(--ink-placeholder)',
    fontStyle: 'italic',
  },
  '.cm-focus-dim-line': {
    opacity: '0.22',
  },
  '.cm-focus-dim-mark': {
    opacity: '0.22',
    transition: 'opacity 180ms ease',
  },
  '.cm-panels': {
    backgroundColor: 'var(--surface-elevated)',
    color: 'var(--ink-primary)',
    borderColor: 'var(--border-subtle)',
    borderRadius: '10px',
    boxShadow: 'var(--shadow-md)',
    marginBottom: '12px',
    fontFamily: 'var(--font-sans)',
    fontSize: '13px',
  },
  '.cm-search': {
    padding: '8px 12px',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    alignItems: 'center',
  },
  '.cm-search input, .cm-search button': {
    fontFamily: 'var(--font-sans)',
    fontSize: '12.5px',
    borderRadius: '6px',
    border: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--canvas-bg)',
    color: 'var(--ink-primary)',
    padding: '4px 8px',
  },
  '.cm-search button': {
    cursor: 'pointer',
  },
  '.cm-search button:hover': {
    backgroundColor: 'var(--surface-hover)',
  },
});

function toggleInlineWrap(view: EditorView, marker: string): boolean {
  const { state } = view;
  const markerLen = marker.length;
  const tr = state.changeByRange((range) => {
    const selected = state.sliceDoc(range.from, range.to);
    const before = range.from >= markerLen ? state.sliceDoc(range.from - markerLen, range.from) : '';
    const after =
      range.to + markerLen <= state.doc.length
        ? state.sliceDoc(range.to, range.to + markerLen)
        : '';

    if (before === marker && after === marker) {
      return {
        changes: [
          { from: range.from - markerLen, to: range.from, insert: '' },
          { from: range.to, to: range.to + markerLen, insert: '' },
        ],
        range: EditorSelection.range(range.from - markerLen, range.to - markerLen),
      };
    }

    if (
      selected.length >= markerLen * 2 &&
      selected.startsWith(marker) &&
      selected.endsWith(marker)
    ) {
      const inner = selected.slice(markerLen, selected.length - markerLen);
      return {
        changes: { from: range.from, to: range.to, insert: inner },
        range: EditorSelection.range(range.from, range.from + inner.length),
      };
    }

    const wrapped = `${marker}${selected}${marker}`;
    return {
      changes: { from: range.from, to: range.to, insert: wrapped },
      range: EditorSelection.range(
        range.from + markerLen,
        range.from + markerLen + selected.length
      ),
    };
  });

  view.dispatch(tr);
  return true;
}

function insertLinkCommand(view: EditorView): boolean {
  const { state } = view;
  const range = state.selection.main;
  const selected = state.sliceDoc(range.from, range.to);
  const looksLikeUrl = /^https?:\/\/\S+$/i.test(selected.trim());

  if (looksLikeUrl) {
    const url = selected.trim();
    const insert = `[link text](${url})`;
    view.dispatch({
      changes: { from: range.from, to: range.to, insert },
      selection: EditorSelection.range(range.from + 1, range.from + 10),
    });
    return true;
  }

  const label = selected || 'link text';
  const insert = `[${label}](https://)`;
  const urlStart = range.from + label.length + 3;
  const urlEnd = urlStart + 8;
  view.dispatch({
    changes: { from: range.from, to: range.to, insert },
    selection: selected
      ? EditorSelection.range(urlStart, urlEnd)
      : EditorSelection.range(range.from + 1, range.from + 1 + label.length),
  });
  return true;
}

function toggleLinePrefix(view: EditorView, prefix: string): boolean {
  const { state } = view;
  const line = state.doc.lineAt(state.selection.main.head);
  if (line.text.startsWith(prefix)) {
    view.dispatch({
      changes: { from: line.from, to: line.from + prefix.length, insert: '' },
    });
  } else {
    view.dispatch({
      changes: { from: line.from, to: line.from, insert: prefix },
    });
  }
  return true;
}

interface FocusDimConfig {
  enabled: boolean;
  granularity: FocusGranularity;
}

const setFocusDimConfig = StateEffect.define<FocusDimConfig>();

const HEADING_RE = /^\s*#{1,6}\s/;
const HR_RE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
const LIST_ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+/;
const FENCE_RE = /^\s*(?:```|~~~)/;
const ABBREV_RE = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|sr|jr|st)\.$/i;

function isStandaloneBlockLine(text: string): boolean {
  return HEADING_RE.test(text) || HR_RE.test(text) || FENCE_RE.test(text);
}

function findActiveBlockLines(
  state: EditorState
): [number, number] {
  const doc = state.doc;
  const sel = state.selection.main;
  const startLineNum = doc.lineAt(sel.from).number;
  const endLineNum = doc.lineAt(sel.to).number;

  // If the user has an active text selection across lines, keep the whole selection un-dimmed.
  if (!sel.empty) {
    return [startLineNum, endLineNum];
  }

  const activeLine = doc.line(startLineNum);
  const trimmed = activeLine.text.trim();
  if (trimmed.length === 0 || isStandaloneBlockLine(activeLine.text)) {
    return [startLineNum, startLineNum];
  }

  // For Markdown list items, focus just the active list item (plus indented continuation lines).
  if (LIST_ITEM_RE.test(activeLine.text)) {
    let blockEnd = startLineNum;
    while (blockEnd < doc.lines) {
      const nextText = doc.line(blockEnd + 1).text;
      if (
        nextText.trim().length === 0 ||
        LIST_ITEM_RE.test(nextText) ||
        isStandaloneBlockLine(nextText) ||
        !/^\s{2,}\S/.test(nextText)
      ) {
        break;
      }
      blockEnd += 1;
    }
    return [startLineNum, blockEnd];
  }

  // Normal prose / blockquote paragraph: group contiguous non-empty prose lines.
  let blockStart = startLineNum;
  let blockEnd = startLineNum;

  while (blockStart > 1) {
    const prevText = doc.line(blockStart - 1).text;
    if (
      prevText.trim().length === 0 ||
      isStandaloneBlockLine(prevText) ||
      LIST_ITEM_RE.test(prevText)
    ) {
      break;
    }
    blockStart -= 1;
  }

  while (blockEnd < doc.lines) {
    const nextText = doc.line(blockEnd + 1).text;
    if (
      nextText.trim().length === 0 ||
      isStandaloneBlockLine(nextText) ||
      LIST_ITEM_RE.test(nextText)
    ) {
      break;
    }
    blockEnd += 1;
  }

  return [blockStart, blockEnd];
}

function findSentenceBounds(paragraphText: string, offset: number): [number, number] {
  const len = paragraphText.length;
  const clamped = Math.max(0, Math.min(offset, len));
  const boundaryRegex = /([.!?]+)["'”’)\]]*(\s+|$)/g;
  const starts: number[] = [0];
  let endedWithSentenceSpace = false;
  let match: RegExpExecArray | null;

  while ((match = boundaryRegex.exec(paragraphText)) !== null) {
    const punct = match[1];
    const trailingSpace = match[2];
    // Skip ellipses like "..." and common abbreviations like "e.g." or "Dr."
    if (punct.length > 1 && /^\.+$/.test(punct)) continue;
    const prefix = paragraphText.slice(0, match.index + punct.length);
    if (punct === '.' && ABBREV_RE.test(prefix)) continue;

    const nextStart = match.index + match[0].length;
    if (nextStart === len && trailingSpace.length > 0) {
      endedWithSentenceSpace = true;
    }
    if (nextStart < len && nextStart > starts[starts.length - 1]) {
      starts.push(nextStart);
    }
  }

  // Cursor sitting at the very end right after ". " begins a fresh sentence
  if (clamped === len && endedWithSentenceSpace) {
    return [len, len];
  }

  starts.push(len);

  for (let i = 0; i < starts.length - 1; i += 1) {
    const start = starts[i];
    const end = starts[i + 1];
    const isLast = i + 1 === starts.length - 1;
    if (clamped >= start && (isLast ? clamped <= end : clamped < end)) {
      return [start, end];
    }
  }

  return [0, len];
}

const dimLineDeco = Decoration.line({ class: 'cm-focus-dim-line' });
const activeLineDeco = Decoration.line({ class: 'cm-focus-active-line' });
const dimMarkDeco = Decoration.mark({ class: 'cm-focus-dim-mark' });

function buildFocusDimDecorations(
  state: EditorState,
  config: FocusDimConfig
): DecorationSet {
  if (!config.enabled || state.doc.length === 0) {
    return Decoration.none;
  }

  const doc = state.doc;
  const sel = state.selection.main;
  const [activeStartLine, activeEndLine] = findActiveBlockLines(state);

  let sentAbsStart = 0;
  let sentAbsEnd = 0;
  const useSentenceMode = config.granularity === 'sentence' && sel.empty;

  if (useSentenceMode) {
    const paraFrom = doc.line(activeStartLine).from;
    const paraTo = doc.line(activeEndLine).to;
    if (paraTo > paraFrom) {
      const paraText = doc.sliceString(paraFrom, paraTo);
      const [relStart, relEnd] = findSentenceBounds(paraText, sel.head - paraFrom);
      sentAbsStart = paraFrom + relStart;
      sentAbsEnd = paraFrom + relEnd;
    } else {
      sentAbsStart = paraFrom;
      sentAbsEnd = paraTo;
    }
  }

  const builder = new RangeSetBuilder<Decoration>();

  for (let lineNum = 1; lineNum <= doc.lines; lineNum += 1) {
    const line = doc.line(lineNum);
    if (lineNum < activeStartLine || lineNum > activeEndLine) {
      builder.add(line.from, line.from, dimLineDeco);
    } else {
      builder.add(line.from, line.from, activeLineDeco);
      if (useSentenceMode && line.to > line.from) {
        if (line.from < sentAbsStart) {
          const dimEnd = Math.min(line.to, sentAbsStart);
          if (dimEnd > line.from) {
            builder.add(line.from, dimEnd, dimMarkDeco);
          }
        }
        if (line.to > sentAbsEnd) {
          const dimStart = Math.max(line.from, sentAbsEnd);
          if (line.to > dimStart) {
            builder.add(dimStart, line.to, dimMarkDeco);
          }
        }
      }
    }
  }

  return builder.finish();
}

function createFocusDimExtension(initialConfig: FocusDimConfig): Extension {
  const configField = StateField.define<FocusDimConfig>({
    create() {
      return initialConfig;
    },
    update(value, tr) {
      for (const effect of tr.effects) {
        if (effect.is(setFocusDimConfig)) {
          return effect.value;
        }
      }
      return value;
    },
  });

  const decorationsField = StateField.define<DecorationSet>({
    create(state) {
      return buildFocusDimDecorations(state, state.field(configField));
    },
    update(decorations, tr) {
      const configChanged = tr.effects.some((e) => e.is(setFocusDimConfig));
      if (tr.docChanged || tr.selection || configChanged) {
        return buildFocusDimDecorations(tr.state, tr.state.field(configField));
      }
      return decorations;
    },
    provide: (field) => EditorView.decorations.from(field),
  });

  return [configField, decorationsField];
}

function createTypewriterExtension(
  enabled: boolean,
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
): Extension {
  if (!enabled) return [];

  let rafId = 0;

  return EditorView.updateListener.of((update) => {
    if (!update.docChanged && !update.selectionSet) return;
    if (!update.view.hasFocus) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      const head = update.state.selection.main.head;
      const coords = update.view.coordsAtPos(head);
      if (!coords) return;

      const containerRect = container.getBoundingClientRect();
      const cursorYInContainer = coords.top - containerRect.top;
      const desiredY = containerRect.height * 0.44;
      const delta = cursorYInContainer - desiredY;

      if (Math.abs(delta) > 16) {
        container.scrollBy({
          top: delta,
          behavior: update.docChanged ? 'auto' : 'smooth',
        });
      }
    });
  });
}

export const FocusEditor = forwardRef<FocusEditorHandle, FocusEditorProps>(function FocusEditor(
  {
    docKey,
    value,
    onChange,
    onTypingActivity,
    onUploadImage,
    scrollContainerRef,
    focusDimming,
    focusGranularity,
    typewriterMode,
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const typewriterCompartment = useRef(new Compartment());

  const onChangeRef = useRef(onChange);
  const onTypingRef = useRef(onTypingActivity);
  const onUploadRef = useRef(onUploadImage);
  const valueRef = useRef(value);
  const focusDimRef = useRef<FocusDimConfig>({
    enabled: focusDimming,
    granularity: focusGranularity,
  });

  onChangeRef.current = onChange;
  onTypingRef.current = onTypingActivity;
  onUploadRef.current = onUploadImage;
  valueRef.current = value;
  focusDimRef.current = { enabled: focusDimming, granularity: focusGranularity };

  const insertImageFiles = async (view: EditorView, files: File[]) => {
    const handler = onUploadRef.current;
    if (!handler) return;

    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const uploaded = await handler(file);
      if (!uploaded) continue;
      const snippet = `![${uploaded.alt}](${uploaded.relativePath})`;
      const pos = view.state.selection.main.head;
      view.dispatch({
        changes: { from: pos, to: pos, insert: snippet },
        selection: EditorSelection.cursor(pos + snippet.length),
      });
    }
  };

  useImperativeHandle(ref, () => ({
    focus() {
      viewRef.current?.focus();
    },
    focusEnd() {
      const view = viewRef.current;
      if (!view) return;
      const end = view.state.doc.length;
      view.dispatch({ selection: EditorSelection.cursor(end) });
      view.focus();
    },
    insertMarkdown(snippet: string) {
      const view = viewRef.current;
      if (!view) return;
      const { from, to } = view.state.selection.main;
      view.dispatch({
        changes: { from, to, insert: snippet },
        selection: EditorSelection.cursor(from + snippet.length),
      });
      view.focus();
    },
    applyFormat(kind) {
      const view = viewRef.current;
      if (!view) return;
      view.focus();
      switch (kind) {
        case 'bold':
          toggleInlineWrap(view, '**');
          break;
        case 'italic':
          toggleInlineWrap(view, '*');
          break;
        case 'code':
          toggleInlineWrap(view, '`');
          break;
        case 'strike':
          toggleInlineWrap(view, '~~');
          break;
        case 'link':
          insertLinkCommand(view);
          break;
        case 'quote':
          toggleLinePrefix(view, '> ');
          break;
        case 'h2':
          toggleLinePrefix(view, '## ');
          break;
      }
    },
  }));

  // Recreate CodeMirror view when switching to a different post file (clean undo history per post)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const formattingKeymap = keymap.of([
      { key: 'Mod-b', run: (v) => toggleInlineWrap(v, '**') },
      { key: 'Mod-i', run: (v) => toggleInlineWrap(v, '*') },
      { key: 'Mod-e', run: (v) => toggleInlineWrap(v, '`') },
      { key: 'Mod-Shift-k', run: (v) => toggleInlineWrap(v, '~~') },
      { key: 'Mod-k', run: insertLinkCommand },
    ]);

    const mediaHandlers = EditorView.domEventHandlers({
      paste(event, view) {
        const items = event.clipboardData?.items;
        if (!items) return false;
        const imageFiles: File[] = [];
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) imageFiles.push(file);
          }
        }
        if (imageFiles.length > 0) {
          event.preventDefault();
          void insertImageFiles(view, imageFiles);
          return true;
        }
        return false;
      },
      drop(event, view) {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
        if (imageFiles.length > 0) {
          event.preventDefault();
          const coords = { x: event.clientX, y: event.clientY };
          const dropPos = view.posAtCoords(coords);
          if (dropPos !== null) {
            view.dispatch({ selection: EditorSelection.cursor(dropPos) });
          }
          void insertImageFiles(view, imageFiles);
          return true;
        }
        return false;
      },
    });

    const state = EditorState.create({
      doc: valueRef.current,
      extensions: [
        history(),
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        syntaxHighlighting(editorialHighlightStyle),
        editorialBaseTheme,
        EditorView.lineWrapping,
        highlightSelectionMatches(),
        placeholder('Begin writing…'),
        formattingKeymap,
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        mediaHandlers,
        createFocusDimExtension(focusDimRef.current),
        typewriterCompartment.current.of(
          createTypewriterExtension(typewriterMode, scrollContainerRef)
        ),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const nextDoc = update.state.doc.toString();
            onChangeRef.current(nextDoc);
            if (
              update.transactions.some(
                (tr) => tr.isUserEvent('input') || tr.isUserEvent('delete')
              )
            ) {
              onTypingRef.current?.();
            }
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey]);

  // Sync external document reloads (e.g., Reload from disk after conflict) without resetting on normal typing
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentText = view.state.doc.toString();
    if (value !== currentText) {
      view.dispatch({
        changes: { from: 0, to: currentText.length, insert: value },
      });
    }
  }, [value]);

  // Sync Focus Dim configuration dynamically via StateEffect
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setFocusDimConfig.of({
        enabled: focusDimming,
        granularity: focusGranularity,
      }),
    });
  }, [focusDimming, focusGranularity]);

  // Reconfigure typewriter scrolling dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: typewriterCompartment.current.reconfigure(
        createTypewriterExtension(typewriterMode, scrollContainerRef)
      ),
    });
  }, [typewriterMode, scrollContainerRef]);

  return <div ref={hostRef} className="folio-cm-host" />;
});

# Daily Do

A one-day planner styled like a notebook page: hourly blocks, vibe bands, and a to-do list per day.
Built with React and Vite. Everything is saved in your browser (localStorage).

## Open it without a server

Double-click `dist/index.html`. It is a single self-contained file.

## Develop

```sh
npm install
npm run dev     # http://localhost:5173
npm run build   # rebuilds dist/index.html
```

## Layout

- `src/App.jsx`: header, day navigation, mode switch, undo, dialogs
- `src/components/DayView.jsx`: hours, blocks, vibe bands, now line
- `src/components/TodoList.jsx`: projects with starred, checkable items
- `src/components/BlockDialog.jsx`, `VibeDialog.jsx`: add and edit forms
- `src/usePlanner.js`: state, saving and undo
- `src/time.js`: day range, vibe colors, time formatting

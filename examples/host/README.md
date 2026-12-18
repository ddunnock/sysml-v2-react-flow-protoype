# Tank supply example

Keep this directory next to the library archive. Use Node 26 and pnpm 12.23.0.

1. Run `pnpm install --frozen-lockfile --ignore-scripts` in this directory.
2. Run `pnpm run dev` and open the local URL.
3. Fold the pump or drag the feed label. Select **Undo** to restore the previous view.
4. Run `pnpm run build` to check the types and create the browser application in `dist/`.
5. Run `pnpm run render` to write the original document to `tank.svg`.

The browser and Node examples use the document in `diagram.ts`.
Only the browser host imports React Flow. The Node example uses approximate font metrics.
The editor keeps changes in memory for the current session.

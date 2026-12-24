/** Renders the instruments away from the page, so that nothing on the screen waits for them. */
import { bank } from './bank';
const post = postMessage as unknown as (m: unknown, t: Transferable[]) => void;
for (const s of bank()) post(s, [s.data.buffer]);
post(null, []);

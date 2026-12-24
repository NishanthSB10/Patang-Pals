import { App } from './app';
const app = new App(document.getElementById('view') as HTMLCanvasElement, document.getElementById('ui')!); (window as unknown as { __dbg: unknown }).__dbg = app.debug(); void app.boot();

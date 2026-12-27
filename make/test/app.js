// Reads the app from its files.

import { readFileSync } from 'node:fs';

const root = new URL('../app/', import.meta.url);
export const read = (path) => {
  const text = readFileSync(new URL(path, root), 'utf8');
  return path.endsWith('.json') ? JSON.parse(text) : text;
};

export const app = read('makecomapp.json');
export const base = read(app.generalCodeFiles.base);

/** A component with its code files read. */
export function component(type, name) {
  const { codeFiles, ...metadata } = app.components[type][name];
  const files = Object.entries(codeFiles).filter(([, path]) => path !== null);
  return { ...metadata, ...Object.fromEntries(files.map(([key, path]) => [key, read(path)])) };
}

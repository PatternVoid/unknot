import fs from 'node:fs';
import path from 'node:path';

export function packageFinder(root: string) {
  const known = new Map<string, string>();
  const find = (dir: string): string => {
    const hit = known.get(dir);
    if (hit !== undefined) return hit;
    const found = dir === root || !dir.startsWith(root) || fs.existsSync(path.join(dir, 'package.json')) ? dir : find(path.dirname(dir));
    known.set(dir, found);
    return found;
  };
  return (file: string) => path.relative(root, find(path.dirname(file))).split(path.sep).join('/') || '.';
}

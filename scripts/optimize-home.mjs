import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const images = fileURLToPath(new URL('../public/images/', import.meta.url));
const output = images + 'home/';
await mkdir(output, { recursive: true });

for (const name of ['articles', 'categories', 'tags', 'archive', 'projects', 'about', 'amelife-dawn']) {
  const background = name === 'amelife-dawn';
  const source = background ? 'backgrounds/amelife-dawn.png' : 'chapters/' + name + '.jpeg';
  for (const mobile of [false, true]) {
    const file = name + (mobile ? '-mobile' : '') + '.webp';
    const width = background ? (mobile ? 960 : 1920) : (mobile ? 600 : 1080);
    const { size } = await sharp(images + source)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: background ? 74 : 82, effort: 5 })
      .toFile(output + file);
    console.log(file, size);
  }
}

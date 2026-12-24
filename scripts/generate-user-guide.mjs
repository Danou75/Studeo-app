import { writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { HELP_GUIDE_FR } from '../constants/help/fr.ts';
import { formatUserGuideMarkdown } from '../constants/help/index.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const targetPath = resolve(root, 'GUIDE_UTILISATEUR.md');

const markdown = formatUserGuideMarkdown(HELP_GUIDE_FR);
writeFileSync(targetPath, markdown, 'utf-8');
console.log(`✅ GUIDE_UTILISATEUR.md généré (${markdown.split('\n').length} lignes)`);

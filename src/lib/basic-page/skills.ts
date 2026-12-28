// Loads the skill files, one for each kind of business. Settings may go to the
// browser; the instructions are for Claude and stay on the server.
import type { SkillSettings } from '../../basic-page/page';
import { findLook } from './looks';

interface SkillFile {
  frontmatter: Omit<SkillSettings, 'id'>;
  rawContent: () => string;
}
const files = import.meta.glob<SkillFile>('../../basic-page/skills/*.md', { eager: true });

export const skills: SkillSettings[] = Object.entries(files)
  .map(([path, { frontmatter: f }]) => {
    const id = path.split('/').pop()!.replace('.md', '');
    for (const t of f.templates) if (!findLook(t)) throw new Error(`skills/${id}.md names a template that does not exist: ${t}`);
    return { id, name: f.name, group: f.group, order: f.order, templates: f.templates, lead: f.lead, links: f.links, place: f.place, menuPictures: f.menuPictures, photoAsk: f.photoAsk, descriptionAsk: f.descriptionAsk };
  })
  .sort((a, b) => a.order - b.order);

export const findSkill = (id: unknown) => skills.find((s) => s.id === id);

export const instructionsFor = (id: string) =>
  Object.entries(files).find(([path]) => path.endsWith(`/${id}.md`))?.[1].rawContent().trim() ?? '';

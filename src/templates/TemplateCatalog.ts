/**
 * Re-exports and extends the project template catalog.
 * File-based starter content can be added under resources/templates later.
 */
export {
  PROJECT_TEMPLATES,
  templatesForFramework,
  getTemplate
} from '../project/templates';

export interface TemplateCategory {
  id: string;
  label: string;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  { id: 'Starter', label: 'Starter' },
  { id: 'E-commerce', label: 'E-commerce' },
  { id: 'Authentication', label: 'Authentication' }
];

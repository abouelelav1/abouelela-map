import { scenariosFor, type CoachQuestion, type Hero, type Scenario } from '@abouelela/shared';
import rawQuestions from '@abouelela/shared/seed/coach-questions.json';
import rawScenarios from '@abouelela/shared/seed/coach-scenarios.json';

/** Bundled, so the coach works offline. CI checks both files (`npm run validate-seed`). */
export const SCENARIOS = (rawScenarios as unknown as { scenarios: Scenario[] }).scenarios;
export const QUESTIONS = (rawQuestions as unknown as { questions: CoachQuestion[] }).questions;
export const getScenarios = (hero: Pick<Hero, 'id' | 'roles'>) => scenariosFor(SCENARIOS, hero);

/*
 * 2026-12-16 (review; the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."; the lead's D1b): which questions are skill questions
 * (skill-question.ts asksAboutSkill, the mirror of TailorIT's asksAboutSkill). The two lists are the lead's: TailorIT's
 * apps/api/src/features/autofill/ai/answer.ts must read every one of them the same way.
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import { asksAboutSkill } from './skill-question';

/** The lead's list of skill questions (TailorIT's tests hold the same). */
const SKILL_QUESTIONS = ['Do you know Python?', 'Can you code in Java?', 'How comfortable are you with SQL?',
  'Rate your Excel proficiency', 'What is your level of Excel?', 'Do you use Salesforce?',
  'Walk us through your experience building REST APIs.', 'How would you rate your Go, from 1 to 5?',
  'Do you have experience with Kubernetes?', 'How many years of experience do you have with React?',
  'Do you have 3+ years of experience with Kafka?', 'Rate your proficiency in SQL',
  'What is your level of experience with Kafka?', 'Describe your experience with Kafka', 'Have you worked with Kafka?',
  'Please speak to your experience with Kafka', 'Are you familiar with GAAP?',
  'Please answer in English: do you know Python?', 'Do you have experience with AWS environments?',
  'Do you have experience in Linux environments?', 'Do you have experience working in cloud environments?',
  'Do you have experience in production environments?', 'Do you have experience in a SaaS environment?',
  'Do you have experience with the Microsoft 365 environment?',
  'Do you have experience with Salesforce settings and configuration?',
  'Do you have experience with compensation and benefits administration?',
  'Do you have experience with pay equity analysis?'];

/** The lead's list of questions that are no skill question: the work history as a whole, the job's conditions, a
 *  spoken language, anything else. */
const NOT_SKILL_QUESTIONS = ['How many years of experience do you have in your current position?',
  'Do you have experience working in a fast-paced environment?', 'Are you willing to use your own tools?',
  'Are you comfortable working in a team setting?', 'Are you comfortable with night shifts?',
  'Are you comfortable with the salary range?', 'Do you know anyone who works here?', 'Rate your interest in this role',
  'What is your hourly rate?', 'What is your level of education?', 'What is your level of experience?',
  'Rate your English', 'What is your level of English?', 'Which languages do you speak?', 'Can you work weekends?',
  'Are you comfortable with up to 25% travel?', 'Are you comfortable with occasional travel?',
  'Are you comfortable with working weekends?', 'Are you comfortable with on-call rotations?',
  'Are you comfortable working in an office five days a week?', 'Could you use a company car?',
  'Do you know the hiring manager?', 'What is your level of comfort with lifting 50 lbs?',
  'How many years have you lived at your current address?', 'How many years have you lived in the United States?',
  'How many years of college have you completed?', 'How many years have you been driving?',
  'How many years have you been with your current employer?', 'How many years of experience do you have in total?',
  'How many years of work experience do you have overall?',
  'How many years of full-time work experience do you have?'];

const asked = (label: string, description = '') => asksAboutSkill({ label, description });

describe('asksAboutSkill (2026-12-16)', () => {
  // Undo proof: drop a pattern of SKILL_QUESTIONS (the "do/can/could you know/use" one, the "comfortable" one, the
  // "level of" one) and its questions read false.
  it('reads every question of the lead’s list as a skill question', () => {
    for (const label of SKILL_QUESTIONS) expect(asked(label), label).toBe(true);
  });

  // Undo proof: put WORKING_CONDITIONS back to the first round's (any environment, setting, schedule or pay, travel
  // with no word before it) and the environments, the settings and the pay's administration read false; drop
  // JOB_CONDITIONS from the comfortable, do-you-know, able-to and level-of patterns and the weekends, the office, the
  // company car, the hiring manager and the lifting read true.
  it('reads none of the lead’s other list as one: the work history as a whole, the job’s conditions, a language',
    () => {
      for (const label of NOT_SKILL_QUESTIONS) expect(asked(label), label).toBe(false);
    });

  it('reads the description as the label, and looks through look-alike letters and letters written one by one', () => {
    expect(asked('Python', 'Your years of experience with it.')).toBe(true);
    expect(asked('Your answer', 'How many years have you lived at your current address?')).toBe(false);
    // A Cyrillic "\u043e" in Python, and "K a f k a" written one by one.
    expect(asked('Do you know Pyth\u043en?')).toBe(true);
    expect(asked('Do you have experience with K a f k a?')).toBe(true);
    expect(asked('')).toBe(false);
  });

  // The narrowing's boundaries: a setting, a shift or the pay is the job's only by the words around it.
  it('reads a setting, a schedule and the pay as the job’s only by a word that makes them so', () => {
    expect(asked('Are you comfortable working in this environment?')).toBe(false);
    expect(asked('Are you comfortable with a rotating schedule?')).toBe(false);
    expect(asked('Are you comfortable with a salary of $50,000?')).toBe(false);
    expect(asked('Are you comfortable with long hours?')).toBe(false);
    expect(asked('Are you comfortable with a 30% travel requirement?')).toBe(false);
    expect(asked('Do you have experience with shift scheduling software?')).toBe(true);
    expect(asked('Do you have experience with payroll systems?')).toBe(true);
  });

  // Undo proof: drop the sum of pay from WORKING_CONDITIONS, the Office suite's or the people's words from
  // JOB_CONDITIONS, SUBSTANCES' lookaheads, or the travel's lookahead, and its case flips. TailorIT's test holds them.
  it('reads the pay offered, a current employee and a substance as none; the Office suite and travel systems as one',
    () => {
      for (const label of ['Are you comfortable with a pay rate of $20/hour?',
        'Are you comfortable with a salary between $70,000 and $90,000?',
        'Are you comfortable with compensation of $50k?', 'Do you know a current employee?',
        'Do you use tobacco products?', 'Do you use illegal drugs?',
        'Have you used illegal drugs in the last 7 years?']) {
        expect(asked(label), label).toBe(false);
      }
      for (const label of ['Are you comfortable with the Office suite?',
        'Are you comfortable using the Office 365 apps?', 'Do you have experience with travel booking systems?',
        'Do you have experience in travel management?']) {
        expect(asked(label), label).toBe(true);
      }
    });
});

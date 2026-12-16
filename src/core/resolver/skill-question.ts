/*
 * 2026-12-16 (review; the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."; the lead's D1b): whether a field asks about a skill (asksAboutSkill): a
 * skills list, experience with something, years with a skill, a level, rating, proficiency or familiarity in one, read
 * in the words of its label or its description. What such a question asks only the resume chosen for the job can say,
 * so it follows that resume, else TailorIT's AI reading it, else the person: never a saved answer, another job's
 * earlier answer, an answer TailorIT prepared or a placeholder (submitted.ts restsOnResume). A question about the work
 * history as a whole (the total years, the years as a title or at an employer) or about anything else (an address, a
 * school, driving, the job's own conditions) is none.
 * It mirrors TailorIT's asksAboutSkill (apps/api/src/features/autofill/ai/answer.ts: SKILL_QUESTIONS, NOT_A_SKILL,
 * WORKING_CONDITIONS, WHOLE_YEARS, LANGUAGE_NAMES, SPOKEN_LANGUAGE, ANSWER_LANGUAGE) over the same word views
 * (apps/api/src/features/autofill/answers/vocabulary.ts wordViews), so both read the same questions as skill
 * questions: it must change with it.
 */
import { detectionViews } from '../guard/fold';
import type { FieldSpec } from '../types/field';

/** Letters or digits written one by one, a space between each ("g e n d e r"): TailorIT's fold.ts SPACED_LETTERS. */
const SPACED_LETTERS = /(?<![\p{L}\p{N}])[\p{L}\p{N}](?: [\p{L}\p{N}]){2,}(?![\p{L}\p{N}])/gu;
/** Every run of what is neither a letter nor a digit. */
const NOT_A_WORD = /[^\p{L}\p{N}]+/gu;

/** The words of each detection view of a text (TailorIT's wordViews): the Guard's views (guard/fold.ts: lower case,
 *  look-alike letters read as Latin), each also with its letters written one by one joined, every run of what is
 *  neither a letter nor a digit read as one space. */
function wordViews(text: string): string[] {
  const views = detectionViews(text);
  const joined = views.map((view) => view.replace(SPACED_LETTERS, (run) => run.replace(/ /g, '')));
  return [...new Set([...views, ...joined].map((view) => view.replace(NOT_A_WORD, ' ').trim()))]
    .filter((view) => view !== '');
}

/** The words that make an environment, a setting, a workplace or an atmosphere the job's ("a fast-paced environment",
 *  "a team setting"); with none it is a skill's ("AWS environments", "a SaaS environment", "Salesforce settings"). */
const SETTING_QUALIFIERS = ['fast paced|fast moving|high pressure|high volume|high stress|high growth|dynamic',
  'collaborative|team|teamwork|office|startup|start up|corporate|remote|hybrid|busy|deadline driven|customer facing',
  'client facing|multicultural|diverse|changing|demanding|structured|unstructured|stressful|flexible'].join('|');
/** The work patterns that make a shift or a schedule the job's ("night shifts", "a rotating schedule"). */
const SHIFT_PATTERNS = ['nights?|days?|evenings?|overnights?|weekends?|holidays?|rotating|rotation|rotational|split',
  String.raw`flexible|variable|irregular|hybrid|graveyard|swing|early|late|morning|on call|\d+ hours?`].join('|');
const SETTING = 'environments?|settings?|workplaces?|atmospheres?';
const SHIFT = 'shifts?|schedules?';
/** The words that make a setting, a schedule, the pay, the hours or the commute the job's own ("this environment", "the
 *  pay", "the salary range", "these hours"). */
const JOB_OWN = 'the|this|that|these|those|our|its|such(?: an?)?';

/**
 * The conditions of a job, never a skill (TailorIT's WORKING_CONDITIONS): its setting after a word that makes it the
 * job's ("a fast-paced environment", "a team setting"), never a technology's ("AWS environments", "a SaaS
 * environment"); a shift or a schedule as a work pattern ("night shifts"); the job's own pay, hours or commute ("the
 * salary range", "these hours", "a salary of"), never the work of pay ("compensation and benefits administration",
 * "pay equity analysis"); its travel, up to three words before it ("up to 25% travel"), and where it is done.
 */
const WORKING_CONDITIONS = [
  String.raw`(?:(?:an?|the|this|our) )?(?:\S+ )?(?:${SETTING_QUALIFIERS})(?: \S+){0,2}? (?:${SETTING})`,
  String.raw`(?:(?:an?|the|this|our) )?(?:\S+ )?(?:${SHIFT_PATTERNS})(?: \S+){0,2}? (?:${SHIFT})`,
  String.raw`(?:${JOB_OWN}) (?:work |working )?(?:${SETTING}|${SHIFT})`,
  String.raw`(?:${JOB_OWN}) (?:\S+ ){0,2}?(?:pay|salary|salaries|compensation|wages?|hours|commute)`,
  String.raw`(?:an? )?(?:\S+ )?(?:pay|salary|salaries|compensation|wages?)(?: rates?| ranges?| bands?)? ` +
    '(?:of|between|from)',
  // Never the work of travel ("travel booking systems", "travel management").
  String.raw`(?:\S+ ){0,3}?(?:travel|traveling|travelling|relocation|relocating|relocate|commuting)` +
    String.raw`(?! (?:booking|management|industry|agency|agencies|agents?|systems?|software|tools?|planning|` +
    String.raw`arrangements?|expenses?|policy|policies|technology|platforms?)\b)`,
  'remote work|working remotely',
].join('|');

/** What may follow a question's "with", "in" or "of" when it asks about the company, the role or the work history as a
 *  whole ("experience in a similar role"), the person's own job ("years of experience in your current position") or
 *  things ("use your own tools"), or the job's conditions (WORKING_CONDITIONS), not a skill. */
const NOT_A_SKILL = String.raw`(?! (?:${[
  'us|our|total|all|this company|the company|this role|the role|this job|the job|this position|the position',
  'a similar|similar|this field|the field|this industry|the industry|the organi[sz]ation',
  '(?:your|my) (?:current|present|last|previous|prior|most recent) (?:role|position|job|title|employer|company)',
  '(?:your|my|their) own',
  WORKING_CONDITIONS,
].join('|')})\b)`;

/** What being comfortable with, able to use, knowing or a level of is never about either: the job's conditions
 *  (weekends, nights, holidays, overtime, long hours, on-call work, an office, working on site or in person, a car,
 *  the physical demands) and people ("Do you know the hiring manager?"). */
const JOB_CONDITIONS = String.raw`(?! (?:${[
  String.raw`(?:\S+ ){0,2}?(?:weekends?|nights?|holidays?|overtime|hours|on call|on site|onsite|in person)`,
  // Never the Office suite ("Are you comfortable with the Office suite?").
  String.raw`(?:\S+ ){0,2}?(?:an?|the|our|this) offices?(?! (?:suite|365|apps?|software|products?|programs?|` +
    String.raw`applications?|tools?)\b)`,
  String.raw`(?:(?:an?|the|your|my|their) )?(?:(?:own|company|personal|private|work|reliable) )?` +
    String.raw`(?:cars?|vehicles?|automobiles?|trucks?)`,
  String.raw`(?:\S+ ){0,3}?(?:lifting|standing|walking|climbing|bending|carrying|kneeling|stooping|crouching|sitting)`,
  String.raw`(?:(?:the|a|an|any|our|your|this|that) )?(?:(?:current|former|other) )?(?:hiring managers?|` +
    String.raw`managers?|recruiters?|interviewers?|` +
    String.raw`supervisors?|employees?|staff|people|persons?|team members?|anyone|anybody|someone|somebody|everyone|` +
    String.raw`everybody)`,
].join('|')})\b)`;

/** What a person may be asked whether they use, never a skill ("Do you use tobacco?", "Have you used illegal
 *  drugs?"): TailorIT's SUBSTANCES. */
const SUBSTANCES = ['tobacco|nicotine|cigarettes?|e cigarettes?|cigars?|vapes?|vaping|drugs?|narcotics|alcohol',
  'marijuana|cannabis|(?:controlled|illegal|illicit) substances?'].join('|');

/** The words that qualify years of experience as a whole ("years of professional experience"), never a skill's. */
const WHOLE_YEARS = 'professional|relevant|hands on|practical|prior|previous|commercial|industry|work|working|paid|' +
  'full time|total|overall|related|combined|direct';

/**
 * The shapes of a question about a skill (TailorIT's SKILL_QUESTIONS), over a word view of its label or description:
 * - a skill, a tool or a technology by its kind ("List your skills", "Which tools have you used?"), never the person's
 *   own things ("Are you willing to use your own tools?");
 * - experience with, using, in, on or of something ("Do you have experience with Kubernetes?"), never in total, with
 *   the company itself, in the person's current position or in the job's conditions;
 * - years of something ("How many years of React experience do you have?"), never years of experience as a whole;
 * - years with or using something ("Do you have 3+ years with React?"), or worked, used or built it ("How many years
 *   have you worked with Kafka?"), never years worked as a whole, at or for an employer, or as a job title;
 * - how well the person knows something ("How proficient are you in Go?", "Are you familiar with GAAP?");
 * - whether they have used, built or worked with something ("Have you worked with Kafka?"), never another name;
 * - whether they know, use or code in something ("Do you know Python?", "Can you code in Java?"), or are able to use
 *   it, never whom or what of the company they know nor the job's conditions (JOB_CONDITIONS: "Could you use a
 *   company car?", "Do you know the hiring manager?");
 * - how comfortable they are with something ("How comfortable are you with SQL?"), never with the job's conditions;
 * - their rating of themselves or their level in something ("Rate your Excel proficiency", "What is your level of
 *   Excel?"), never their interest, nor a level of education, of experience or of comfort with a physical demand;
 * - experience building, developing, designing or implementing something ("Walk us through your experience building
 *   REST APIs.").
 */
const SKILL_QUESTIONS: readonly RegExp[] = [
  new RegExp(String.raw`(?<!\b(?:your|my|their) own (?:\S+ ){0,2})\b(?:skills?|skillsets?|skill sets?|technologies|` +
    String.raw`tech stacks?|technology stacks?|frameworks?|programming languages?|tools?)\b`),
  new RegExp(String.raw`\bexperienced? (?:\S+ ){0,4}?(?:with|using|in|on|of)\b${NOT_A_SKILL}`),
  new RegExp(String.raw`\byears? (?:of )?(?:(?:${WHOLE_YEARS}) )*(?!(?:${WHOLE_YEARS}|of|experience)\b)\S+` +
    String.raw`(?: \S+){0,2}? experience\b`),
  new RegExp(String.raw`\byears? (?:of experience |experience )?(?:with|using)\b` +
    String.raw`(?! (?:your|my|their) (?:current|present|last|previous)\b)${NOT_A_SKILL}`),
  new RegExp(String.raw`\byears? (?:have|did|do|has) you (?:been )?(?:worked|working|used|using|programmed|` +
    String.raw`programming|coded|coding|written|writing|developed|developing|built|building) (?!(?:for|at|as|here|` +
    String.raw`there|in total|in all|full time|part time|before|previously|with us|for us)\b)\S`),
  new RegExp(String.raw`\b(?:proficien(?:t|cy|cies)|familiar(?:ity)?|knowledge(?:able)?|expertise|expert|` +
    String.raw`competen(?:t|ce|cy|cies)|skilled|versed)\b(?: \S+){0,3}? (?:with|in|of|on|at|using)\b${NOT_A_SKILL}`),
  new RegExp(String.raw`\bhave you (?:ever )?(?:\S+ )?(?!(?:used|using) (?:\S+ ){0,2}?(?:${SUBSTANCES})\b)` +
    String.raw`(?:used|using|worked with|working with|built|building|` +
    String.raw`developed|developing|implemented|integrated|deployed|administered|configured|programmed|programming|` +
    String.raw`coded|coding|written|writing)\b(?!(?: \S+){0,3} names?\b)(?! (?:us|our|for us|here|this company|` +
    String.raw`the company)\b)`),
  new RegExp(String.raw`\b(?:do|can|could) you (?:\S+ )?(?!use (?:\S+ ){0,2}?(?:${SUBSTANCES})\b)` +
    String.raw`(?:know|use|code|program|script|develop|write code)` +
    String.raw`(?: in| with| using)?\b(?! (?:if|whether|when|where|what|which|why|who|whom|anyone|anybody|someone|` +
    String.raw`somebody|any|about|of|that)\b)(?! how\b(?! to\b))(?!(?: \S+){0,3} names?\b)${NOT_A_SKILL}` +
    JOB_CONDITIONS),
  new RegExp(String.raw`\bable to (?:use|code|program|operate)\b(?!(?: \S+){0,3} names?\b)${NOT_A_SKILL}` +
    JOB_CONDITIONS),
  new RegExp(String.raw`\bcomfortable (?:\S+ ){0,3}?(?:with|using|in)\b(?= \S)${NOT_A_SKILL}${JOB_CONDITIONS}`),
  new RegExp(String.raw`\b(?:rate|rating) (?:of )?(?:your|yourself)\b(?! (?:\S+ ){0,2}?(?:interests?|satisfaction|` +
    String.raw`availability|likelihood|application|applying|candidacy|fit)\b)`),
  new RegExp(String.raw`\blevel (?:of|in|with)\b(?! (?:education|educational|schooling|study|studies|degree|` +
    String.raw`experience|seniority|responsibility|clearance|security clearance|authority|commitment|interest)\b)` +
    NOT_A_SKILL + JOB_CONDITIONS),
  new RegExp(String.raw`\bexperienced? (?:\S+ ){0,2}?(?:building|developing|designing|implementing|programming|` +
    String.raw`coding|writing|deploying|integrating|architecting|configuring|administering|automating|scripting|` +
    String.raw`debugging|testing)\b`),
];

/** The languages a question may name. */
const LANGUAGE_NAMES = ['english|spanish|french|german|mandarin|chinese|cantonese|japanese|korean|portuguese|italian',
  'arabic|hindi|russian|dutch'].join('|');

/** A spoken language asked about ("Are you fluent in Spanish?", "Do you speak French?"), which the profile's languages
 *  answer, never a skill; never speaking to, about or at something ("Please speak to your experience with Kafka"),
 *  nor public speaking. */
const SPOKEN_LANGUAGE = new RegExp(String.raw`\b(?:(?<!public )speak(?:s|ing)?\b(?! (?:to|about|on|with|up|at)\b)|` +
  String.raw`spoken\b(?! (?:to|about|on|with|at)\b)|fluen(?:t|cy)|bilingual|multilingual|native speaker|` +
  String.raw`mother tongue|${LANGUAGE_NAMES})\b`);

/** A language the answer is to be written in ("Please answer in English"), taken out of a question's words before
 *  SPOKEN_LANGUAGE reads them: the language is not what it asks. */
const ANSWER_LANGUAGE = new RegExp(String.raw`\b(?:answers?|answered|answering|respond|responses?|reply|replies|` +
  String.raw`write|written|complete|completed|submit|submitted|fill|filled)\b(?: \S+){0,3}? in ` +
  String.raw`(?:${LANGUAGE_NAMES})\b`, 'g');

/** Whether a field asks about a skill (module header), by the words of its label or its description: one of
 *  SKILL_QUESTIONS' shapes, a spoken language aside. */
export function asksAboutSkill(spec: Pick<FieldSpec, 'label' | 'description'>): boolean {
  const views = [spec.label, spec.description].flatMap(wordViews);
  if (views.some((view) => SPOKEN_LANGUAGE.test(view.replace(ANSWER_LANGUAGE, ' ')))) return false;
  return views.some((view) => SKILL_QUESTIONS.some((pattern) => pattern.test(view)));
}

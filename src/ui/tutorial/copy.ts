/*
 * Words of the practice page (tutorial.html) alone, kept out of COPY so the sidebar bundle never carries them. Drafts
 * for the owner's review (2026-12-07, docs/SPEC-AMENDMENTS.md §32: "make the tutorial page so that a new user can see
 * and know how to work it").
 *
 * The page reuses the panel's own words where it draws the panel's own controls (COPY.panel.fill, PAGE_COPY.panel.step,
 * PAGE_COPY.applied.title, PAGE_COPY.sidebar.open, COPY.profile.back and the set-up view's every word), so what it
 * teaches reads exactly as the real panel does. The employer, Stitchwell Studio, and its posting are made up. No
 * sentence names a value of the person's: the banner, the tips and the done view speak of their profile, never from it.
 */

/** The practice form's fields, by key (ui/tutorial/practice.ts PRACTICE_FIELDS). */
export type PracticeKey = 'first' | 'last' | 'email' | 'phone' | 'city' | 'linkedin' | 'resume' | 'coverLetter' | 'school'
  | 'degree' | 'whyFit' | 'gender' | 'veteran';

export const TUTORIAL_COPY = {
  /** The made-up employer's page: its posting, its form's labels and choices, and its thanks. */
  posting: {
    initials: 'SS',
    company: 'Stitchwell Studio',
    title: 'Junior Data Analyst',
    meta: 'Remote (US) · Full-time',
    aboutHeading: 'About The Role',
    about: [
      'Stitchwell Studio makes made-to-measure sewing patterns for home sewists, and our small data team turns order and fit feedback into better sizing.',
      'As a Junior Data Analyst you will clean and join our order data, keep our weekly dashboards honest, and help designers test new size charts.',
    ],
    bullets: [
      'Write SQL and spreadsheet models that answer questions from design and support.',
      'Keep the weekly sales and returns dashboards accurate and easy to read.',
      'Share what you find in short notes the whole studio can follow.',
    ],
    formHeading: 'Apply For This Job',
    step: (n: number, of: number) => `Step ${n} of ${of}`,
    stepTitles: { 1: 'Your Details', 2: 'A Few Questions' } as Readonly<Record<1 | 2, string>>,
    required: '* Required',
    labels: {
      first: 'First Name',
      last: 'Last Name',
      email: 'Email',
      phone: 'Phone',
      city: 'Location (City)',
      linkedin: 'LinkedIn Profile',
      resume: 'Resume/CV',
      coverLetter: 'Cover Letter',
      school: 'School',
      degree: 'Degree',
      whyFit: 'Why are you a good fit for this role?',
      gender: 'Gender',
      veteran: 'Veteran Status',
    } satisfies Record<PracticeKey, string>,
    choose: 'Select…',
    decline: 'Decline to self-identify',
    options: {
      gender: ['Female', 'Male', 'Non-binary', 'Decline to self-identify'],
      veteran: ['I am a protected veteran', 'I am not a protected veteran', 'Decline to self-identify'],
    },
    attach: 'Attach',
    attached: (label: string) => `Attached: ${label}`,
    practiceFile: 'Practice file',
    letterFile: 'Cover letter for Stitchwell Studio (sample)',
    noFile: 'No file chosen',
    remove: 'Remove',
    next: 'Next Step',
    submit: 'Submit',
    requiredError: 'Fill in the required fields marked with an asterisk first.',
    thanks: 'Thanks for applying to Stitchwell Studio.',
    thanksMore: 'This made-up studio got nothing: your practice application stayed on this page.',
  },
  /** The strip under the bar: whose profile the practice fills with. */
  banner: {
    sample: 'Practicing with a sample profile; set up your TailorIT account at the end to practice with your own.',
    mine: 'Practicing with your TailorIT profile; it stays on this page.',
    refused: "Your profile couldn't be read just now, so this practice uses a sample.",
    useMine: 'Practice With My Profile',
    useMineNote: 'Practice With My Profile starts the practice again with your details.',
  },
  /** The card before the tour. */
  welcome: {
    title: 'Welcome To TailorIT Autofill',
    body: 'Practice on a sample application for about two minutes; nothing you enter here is sent anywhere.',
    start: 'Start Tour',
    explore: 'Explore On My Own',
  },
  /** The coach marks (ui/tutorial/tour-steps.ts), one per step. */
  tour: {
    steps: {
      1: { title: 'Find TailorIT On Job Pages',
        body: 'On an application Autofill works on, its panel opens by itself; this TailorIT button at the right edge brings it back, so choose it now.' },
      2: { title: 'See The Job At A Glance',
        body: "The panel shows the job you're applying for and how well your resume matches it." },
      // 2026-12-11 (the owner's cover-letter setting): under "Only when the application requires it" an optional
      // cover-letter field is left empty, so "if the form asks" no longer held.
      3: { title: 'Check Your Resume And Letter',
        body: "Autofill attaches the resume shown here, and a cover letter as your cover letter setting says; TailorIT's AI writes one when you have none." },
      4: { title: 'Try Autofill', body: 'Autofill fills the form from your TailorIT profile; choose it to try.' },
      5: { title: 'Watch It Fill',
        body: 'The list ticks each field as it fills; an empty circle marks one left for you, and choosing its row finds it on the page.' },
      6: { title: 'Go To The Next Page',
        body: "Continue To The Next Page presses the form's own Next, and Autofill fills the next page by itself." },
      7: { title: 'Read AI Drafts',
        body: "Autofill has TailorIT's AI draft open answers like this one (here, a written sample); read and edit each before you submit." },
      8: { title: 'Choose What It Does For You',
        body: "In Settings, Next page, Submit and Sign-in stay Manual until you change them, and you choose what TailorIT's AI may write." },
      9: { title: "Submit When You're Ready",
        body: 'Autofill never submits for you unless you turn that on; choose Submit Application to finish.' },
    } as Readonly<Record<TourStepNumber, { title: string; body: string }>>,
    next: 'Next',
    finish: 'Finish',
    close: 'Close the tour',
    restart: 'Restart Tour',
    badge: 'Practice',
    /** The pill's name in a step's hint. */
    pill: 'the TailorIT button',
    counter: (n: number, of: number) => `${n} of ${of}`,
    hint: (control: string) => `Choose ${control} to go on.`,
    /** What a screen reader hears as a step opens. */
    status: (n: number, of: number, title: string) => `Step ${n} of ${of}: ${title}`,
  },
  /** What the practice says in place of what it never does. */
  practice: {
    draft: "I enjoy turning messy data into clear charts that people can act on, and Stitchwell Studio's work on fit feedback is the kind of problem I like. In my studies and projects I cleaned survey data, wrote SQL and built simple dashboards, and I would bring that care, patient checking and plain writing to your weekly reports.",
    draftRewrite: 'Turning fit feedback into better sizing is exactly the problem I want to work on. I bring careful SQL, tidy spreadsheets and dashboards people actually read, and I check my numbers twice before I share them. I would be glad to help your designers test new size charts with clear, honest data.',
    tailor: "In this practice nothing is written; on a real job, TailorIT's AI tailors your resume when you choose Tailor Resume.",
    letter: "In this practice nothing is written; on a real job, TailorIT's AI writes a cover letter when you choose Generate Cover Letter.",
    editWithAi: "This is a written sample; on a real application, Edit With AI has TailorIT's AI rewrite the answer as you ask.",
    settings: "On a real job page this opens Settings, where you choose Manual or Auto and what TailorIT's AI may write.",
    queue: 'On real job pages, the Queue tab opens the jobs you queue in TailorIT one by one, for Autofill to fill.',
    elsewhere: 'This works on real job pages; in this practice it does nothing.',
    attach: 'In this practice no file is read; on a real application, Autofill attaches your resume for you.',
    askAnswer: "Practice answer: on a real application, TailorIT's AI answers your question from your resume and the posting.",
    sampleMatch: 'Sample match',
  },
  /** The panel after the practice's Submit. */
  done: {
    practice: 'This was practice: nothing was sent to anyone.',
    score: (percent: number) => `Your Profile Is ${percent}% Complete`,
    pinTitle: 'Pin TailorIT Autofill',
    pin: "Pin TailorIT Autofill from Chrome's puzzle-piece menu so its icon is one click away.",
    reload: 'Job pages you opened before installing need a reload before Autofill can read them.',
    unsupported: "On a site Autofill can't fill yet, the toolbar icon still opens the panel, where Add This Job saves it to TailorIT.",
    sites: "Open any application on Greenhouse, Lever, Workday, Ashby, iCIMS and many more, and TailorIT's button shows at the right edge.",
    noticeTitle: 'What TailorIT Autofill Reads And Sends',
    again: 'Practice Again',
    closeTab: 'You can close this tab now.',
  },
} as const;

/** The tour's numbered steps (the welcome card is none of them). */
export type TourStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

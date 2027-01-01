export const features = [
  {
    id: 'question-bank',
    maturity: 'BUILT · implementation in code; live import not verified',
    title: 'Good questions deserve a second sitting.',
    label: 'Question banks',
    description:
      'Create questions by subject, keep approved questions ready to reuse, and bring existing question sets into the bank through imports.',
    benefit: 'Start your next assessment from material your school already owns.',
    role: 'Teachers and School Admins',
    details: [
      'Write objective questions and essays.',
      'Organise questions by subject, topic, and difficulty.',
      'Preview questions before adding them to an exam.',
    ],
  },
  {
    id: 'exam-planning',
    maturity: 'BUILT · implementation in code; live sitting not verified',
    title: 'Prepare the paper. Plan the sitting.',
    label: 'Exam planning',
    description:
      'Build a paper from approved questions, set its duration and instructions, and schedule the sitting for the right classes.',
    benefit: 'Keep the question paper and the exam timetable connected.',
    role: 'Teachers and School Admins',
    details: [
      'Choose questions and adjust their order.',
      'Configure question and option shuffling.',
      'Publish an exam pack for the school server.',
    ],
  },
  {
    id: 'school-lab',
    maturity: 'BUILT · end-to-end offline acceptance not verified',
    title: 'Prepared for the school network.',
    label: 'Local exam delivery',
    description:
      'The platform is designed for prepared sittings served by a school server over the local network. The server, network and power must be available in the lab.',
    benefit: 'Keep prepared assessments available inside the school lab.',
    role: 'Students and invigilators',
    details: [
      'Load exam packs and student records before the sitting.',
      'Use the invigilator console to open and supervise sittings.',
      'Work with prepared exam data locally, then sync records when a connection is available.',
    ],
  },
  {
    id: 'marking',
    maturity: 'BUILT · manual essay marking; live workflow not verified',
    title: 'A score is only the start of the review.',
    label: 'Marking and review',
    description:
      'Objective answers are scored by the exam engine. Teachers mark essay answers for their assigned courses, then review the results before release.',
    benefit: 'Bring objective scoring and teacher judgement into the same result.',
    role: 'Teachers and School Admins',
    details: [
      'Review individual answers and award essay marks.',
      'Record marking feedback.',
      'Keep review and release as separate steps.',
    ],
  },
  {
    id: 'families',
    maturity: 'BUILT · parent access code; live account flow not verified',
    title: 'Give families a clearer view of progress.',
    label: 'Parent access',
    description:
      'Parents switch between their linked children, see results the school has released, and follow performance by subject.',
    benefit: 'Share the results that are ready, with the families they belong to.',
    role: 'Parents',
    details: [
      'See released scores and grades.',
      'Review subject performance over time.',
      'Read school notices and manage notification preferences.',
    ],
  },
  {
    id: 'school-management',
    maturity: 'BUILT · implementation in code; deployment not verified',
    title: 'Your school, with its own workspace.',
    label: 'School administration',
    description:
      'Manage classes, subjects, teacher assignments, students, and guardians. Set the school name, logo, and colours from the School Admin portal.',
    benefit: 'Keep people, academic structure, and school identity together.',
    role: 'School Admins',
    details: [
      'Assign teachers to classes and subjects.',
      'Manage student and guardian records.',
      'Configure branding and school domain settings.',
    ],
  },
] as const;

export const roles = [
  {
    name: 'School Admin',
    route: '/sch-admin',
    task: 'Bring the school together.',
    description:
      'Manage people and classes, organise assessments, and decide when reviewed results are ready for families.',
    scenario: 'The new term is starting.',
    steps: [
      'Set up classes and subjects.',
      'Assign teachers and connect guardian records.',
      'Schedule sittings and release reviewed results.',
    ],
  },
  {
    name: 'Teacher',
    route: '/teach',
    task: 'Spend more time on learning.',
    description:
      'Prepare question banks and exams, review student answers, and mark essays for the courses you teach.',
    scenario: 'A mixed objective-and-essay assessment needs review.',
    steps: [
      'Prepare and preview the questions.',
      'Build the exam and schedule its sitting.',
      'Review answers, award essay marks, and record feedback.',
    ],
  },
  {
    name: 'Parent',
    route: '/parent',
    task: 'Follow the learning journey.',
    description:
      'See released results for your linked children, follow subject progress, and read school notices.',
    scenario: 'You want to understand your child’s latest results.',
    steps: [
      'Select your linked child.',
      'Open released results and review subject trends.',
      'Read the school’s notices and set your notification preferences.',
    ],
  },
  {
    name: 'Platform Owner',
    route: '/platform',
    task: 'Support schools as they grow.',
    description:
      'Create school workspaces, invite their first administrators, and monitor connected school servers.',
    scenario: 'Another school is joining the platform.',
    steps: [
      'Create the school and its licence settings.',
      'Generate a single-use invitation for the first School Admin.',
      'Review server health and manage software release information.',
    ],
  },
] as const;

export const workflow = [
  {
    title: 'Set up your school',
    who: 'Platform Owner → School Admin',
    place: 'Cloud',
    text: 'The Platform Owner creates the school and shares a first-admin invitation. The admin claims the account, sets up an authenticator, and organises the school’s classes, subjects, and users.',
  },
  {
    title: 'Prepare the assessment',
    who: 'Teacher / School Admin',
    place: 'Cloud',
    text: 'Create or import questions, review the approved bank, and build an exam. Set instructions and timing, assign classes, and schedule the sitting.',
  },
  {
    title: 'Get the lab ready',
    who: 'School team / invigilator',
    place: 'School network',
    text: 'Install and activate the school server, load the exam pack and student roster, and check readiness before opening the sitting. Preparation requires access to the cloud or a supported sync transfer.',
  },
  {
    title: 'Let students focus',
    who: 'Student / invigilator',
    place: 'School network',
    text: 'Students use the lab’s exam address and sitting key to answer and submit. The designed flow serves a prepared sitting over the local network; the school server, network and power need to stay available. Full offline acceptance is still to be verified.',
  },
  {
    title: 'Sync and review',
    who: 'Teacher / School Admin',
    place: 'School → Cloud',
    text: 'The school server syncs results when connectivity is available. Teachers review objective scores and mark essay answers for their assigned courses.',
  },
  {
    title: 'Share results when ready',
    who: 'School Admin → Parent',
    place: 'Cloud',
    text: 'An authorised user releases the reviewed results. Parents can then see released results for their linked children and follow subject progress through their account.',
  },
] as const;

export const faqs = [
  {
    question: 'Can students take an exam without internet?',
    answer:
      'The platform is designed for prepared sittings served by a school server over the local network. The server, local network and power need to be available. Cloud preparation and syncing require a connection. Full offline acceptance is still to be verified.',
  },
  {
    question: 'How does a school get an account?',
    answer:
      'School onboarding is managed by a Platform Owner. They create the school and share a single-use invitation with its first School Admin. That admin sets a password and completes authenticator setup. There is no public self-service registration.',
  },
  {
    question: 'Can teachers mark essay answers?',
    answer:
      'The current teacher and results code supports manual essay marking for assigned courses. Objective scoring and essay marking are separate steps, followed by result review before release.',
  },
  {
    question: 'Can parents see every student’s results?',
    answer:
      'The parent portal code limits results to linked children and released results. The live account flow has not yet been demonstrated in this environment.',
  },
  {
    question: 'Do students sign in on this website?',
    answer:
      'Students take exams using the address supplied by their school in the computer lab. This website links to the cloud workspaces for School Admins, teachers, parents, and Platform Owners.',
  },
  {
    question: 'Can the school use its own identity?',
    answer:
      'School Admin settings include school name, logo URL, primary and secondary colours, and a subdomain setting. A public subdomain also needs deployment and DNS configuration.',
  },
] as const;

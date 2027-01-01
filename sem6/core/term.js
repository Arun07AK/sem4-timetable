// Everything that changes from one semester to the next lives in this file and data/timetable.js.

export const TERM = {
  name: 'Semester 6',
  short: 'Sem 6',
  range: 'January to May 2027',
  college: 'CSE, Thapar',
  // The Semester 6 timetable is not out yet. Until it is, Semester V's classes stand in for it
  // and every design says so. Set to null once data/timetable.js holds the real thing.
  sample: {
    short: 'Sample classes',
    long: 'The Semester 6 timetable is not out yet, so these are last semester’s classes, as a sample. The dates, holidays and exams are the real Semester 6 calendar.',
  },
  // From the Dean of Academic Affairs' calendar for the even semester 2026-27.
  teaching: [['2027-01-04', '2027-02-26'], ['2027-03-23', '2027-05-07']],
  exams: [
    { id: 'MST', name: 'Mid-semester tests', from: '2027-03-01', to: '2027-03-17' },
    { id: 'EST', name: 'End-semester tests', from: '2027-05-10', to: '2027-05-26' },
  ],
  breaks: [{ name: 'Holi break', from: '2027-03-18', to: '2027-03-22' }],
  // Dates from the Dean's calendar; names from the Punjab Government's 2027 holiday list.
  holidays: {
    '2027-01-15': 'Guru Gobind Singh Ji’s birthday',
    '2027-01-26': 'Republic Day',
    '2027-02-20': 'Guru Ravidas Ji’s birthday',
    '2027-03-06': 'Maha Shivratri',
    '2027-03-10': 'Id-ul-Fitr',
    '2027-03-22': 'Holi',
    '2027-04-14': 'Vaisakhi',
    '2027-04-15': 'Ram Navami',
  },
  noTeaching: ['2027-01-25', '2027-04-16'],
  // A Saturday that runs another day's classes.
  swaps: { '2027-01-30': 'monday', '2027-04-24': 'friday' },
  notes: [
    { name: 'See your EST answer sheets', from: '2027-05-20', to: '2027-05-21' },
    { name: 'See your EST answer sheets', from: '2027-05-27', to: '2027-05-28' },
  ],
  // Academic Regulations (March 2026), 1.3 iii: 75% of lectures, tutorials and practicals together, per course.
  attendance: 0.75,
};

// Slot 1 starts at 8:00 and every slot is 50 minutes, back to back.
export const SLOT_START = 480;
export const SLOT_MINS = 50;
export const SLOTS = 14;

// title: the full name. short: fits a small space. tiny: what people actually call it.
export const COURSES = {
  UML501: ['Machine Learning', 'Machine Learning', 'ML'],
  UCS503: ['Software Engineering', 'Software Engg', 'SE'],
  UCS553: ['Enterprise Web Application', 'Web App', 'EWA'],
  UCS510: ['Computer Architecture & Organization', 'Architecture', 'CAO'],
  UCS420: ['Cognitive Computing', 'Cognitive', 'CC'],
  UCS421: ['Ethics & Risk Mitigation in AI', 'AI Ethics', 'ERM'],
  UCS531: ['Cloud Computing', 'Cloud', 'Cloud'],
  UCS532: ['Computer Vision', 'Vision', 'CV'],
  UCS534: ['Computer & Network Security', 'Security', 'CNS'],
  UCS537: ['Source Code Management', 'Source Code', 'SCM'],
  UCS539: ['Finance, Accounting & Valuation', 'Finance', 'FAV'],
  UCS542: ['UI & UX Specialist', 'UI & UX', 'UX'],
  UCS548: ['Foundation of Data Science', 'Data Science', 'FDS'],
  UCS550: ['Network Defence', 'Net Defence', 'ND'],
  UCS551: ['Conversational AI', 'Conv. AI', 'ConvAI'],
  UCS668: ['Edge AI & Robotics', 'Edge AI', 'Edge'],
  UMC513: ['Linear Algebra for AI & ML', 'Linear Algebra', 'LA'],
  UCS002: ['Introduction to Cyber Security', 'Cyber Security', 'Cyber'],
  UHU016: ['Introductory French', 'French', 'French'],
  UHU017: ['Introduction to Cognitive Science', 'Cognitive Science', 'CogSci'],
  UHU018: ['Introduction to Corporate Finance', 'Corp. Finance', 'CorpFin'],
  UMA069: ['Graph Theory & Applications', 'Graph Theory', 'Graphs'],
  UTD004: ['Campus 2 Corporate', 'Campus 2 Corp', 'C2C'],
};

export const ELECTIVES = {
  PE: { name: 'Elective-I', codes: ['UCS531', 'UCS532', 'UCS534', 'UCS537', 'UCS539', 'UCS542', 'UCS548', 'UCS550', 'UCS551', 'UCS668', 'UMC513'] },
  // UHU017 is offered but has no hours anywhere in the workbook.
  GE: { name: 'Generic Elective', codes: ['UCS002', 'UHU016', 'UHU017', 'UHU018', 'UMA069', 'UTD004'] },
};

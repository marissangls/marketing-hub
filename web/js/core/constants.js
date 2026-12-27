// status keys are fixed in the data; only the labels differ per kind of product
export const STATUS = {
  baru: 'Not contacted',
  dihubungi: 'Contacted',
  noresp: 'No response',
  tertarik: 'Interested',
  gabung: 'Converted',
  tidak: 'Dropped',
};

export const STATUS_BY_KIND = {
  exchange: { tertarik: 'Induction', gabung: 'Applied', tidak: 'Canceled' },
  local: { tertarik: 'Accepted', gabung: 'Approved', tidak: 'Rejected' },
  event: { tertarik: 'Confirmed', gabung: 'Attended', tidak: 'Canceled' },
};

// how far an exchange participant is, in the same words as EXPA
export const EXCHANGE_STAGES = {
  signup: 'Sign-up',
  applied: 'Applied',
  accepted: 'Accepted',
  approved: 'Approved',
  realized: 'Realized',
  finished: 'Finished',
  completed: 'Completed',
};

export const PRODUCT_KINDS = {
  exchange: 'Exchange (applied)',
  local: 'Selection (approved)',
  event: 'Event (attended)',
};

export const CONVERSION_LABEL = { exchange: 'applied', local: 'accepted', event: 'realized', ja: 'realized' };

export const STATUS_RANK = { baru: 0, noresp: 1, dihubungi: 2, tidak: 3, tertarik: 4, gabung: 5 };

export const CONCERNS = [
  'No concern',
  'Financial issues',
  'University timeline',
  'Parents permission',
  'Country preference',
  'Related field',
  'Program information',
  'Language barrier',
  'Safety abroad',
  'Going alone',
  'Time commitment',
  'Visa and documents',
  'Selection process',
  'Accommodation',
];

export const VIEWS = [
  'overview',
  'leads',
  'cross-sell',
  'ogx',
  'targets',
  'social',
  'content',
  'activities',
  'messages',
  'team',
  'setup',
];

export const MONTHS = ['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];

export const ACTIVITY_STATUSES = ['Not Started', 'In Progress', 'Finished'];

export const ACTIVITY_TYPES = ['Booth', 'Class visit', 'Guerilla', 'Offline event', 'Other'];

// roles: position sets what you can do, function sets which products you manage
export const POSITIONS = {
  admin: ['Superadmin', 4],
  vp: ['VP', 3],
  mb: ['Functional or TL', 2],
  staff: ['Staff', 1],
};

export const FUNCTIONS = ['Marketing', 'OGX', 'EWA'];

// how each function is written on screen
export const FUNCTION_NAMES = { Marketing: 'Marketing', OGX: 'oGX', EWA: 'EwA' };

// lowest level that may use a button: 1 Staff, 2 Functional or TL, 3 VP, 4 Superadmin
export const ACTION_LEVELS = {
  expa: 2,
  igsync: 2,
  igopen: 4,
  xls: 2,
  import: 2,
  del: 2,
  delrec: 2,
  smonth: 2,
  month: 2,
  tpl: 2,
  doimp: 2,
  doxls: 2,
  prod: 3,
  csv: 3,
  json: 3,
  newacc: 3,
  person: 3,
  resetpw: 3,
  mem: 3,
  viewas: 4,
};

export const PAGE_TITLES = {
  overview: ['Overview', 'Sign-ups, targets and what needs attention'],
  leads: ['Leads', 'Everyone who signed up, across all products'],
  'cross-sell': [
    'Cross-sell',
    'People who do not have the chosen product yet. Do-not-contact and "no" for nurturing are left out.',
  ],
  ogx: ['oGX', 'Exchange participants, from sign-up to completed'],
  targets: ['Targets', 'Target against achieved, week by week'],
  social: ['Social media', 'Instagram reach, followers and audience'],
  content: ['Content', 'Posts and how they performed'],
  activities: ['Physical activity', 'Booths, class visits and other offline marketing'],
  messages: ['Messages', 'Filled in automatically: [name], [sender], [product], [from]'],
  team: ['Team', 'Who can use the hub, and as what'],
  setup: ['Setup', 'Products, imports and backups'],
};

export const PAGE_ACTIONS = {
  overview: '<button class="b p" data-a="add">Add lead</button>',
  leads:
    '<button class="b" data-a="import">Paste from Sheets</button><button class="b" data-a="xls">Import Excel</button><button class="b p" data-a="add">Add lead</button>',
  content: '<button class="b p" data-a="rec" data-c="content" data-id="">Add content</button>',
  activities: '<button class="b p" data-a="rec" data-c="activities" data-id="">Add activity</button>',
};

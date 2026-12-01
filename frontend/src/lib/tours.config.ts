/**
 * Page guides ("tours") — all the words live here.
 *
 * - One entry per page. `version`: raise it when you change a guide a lot, so people who already
 *   saw the old one see the new one once.
 * - `target`: a CSS selector, normally '[data-tour="…"]' (add that attribute to the element).
 *   Leave it out for a centred card. If the target is missing or hidden the step is skipped.
 * - `fallbackTarget`: used when `target` is hidden (e.g. a closed panel → the button that opens it).
 * - Keep titles short and bodies to one or two plain sentences.
 */
export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'auto';

export type TourStep = {
  target?: string;
  fallbackTarget?: string;
  title: string;
  body: string;
  placement?: TourPlacement;
};

export type PageTourConfig = { version: number; steps: TourStep[] };

export type TourPageKey = 'home' | 'templates' | 'interactive' | 'editor';

export const TOURS: Record<TourPageKey, PageTourConfig> = {
  home: {
    version: 1,
    steps: [
      { title: 'Welcome to StampDraw', body: 'You can design your own stamp here.' },
      { target: '[data-tour="start-designing"]', title: 'Start Designing', body: 'Press here to make a new stamp.', placement: 'bottom' },
      { target: '[data-tour="ready-designs"]', title: 'Ready-made designs', body: 'Or pick a ready-made design and change the details.', placement: 'bottom' },
    ],
  },

  templates: {
    version: 1,
    steps: [
      { title: 'Ready-made designs', body: 'Choose a design you like. You can change all the words later.' },
      { target: '[data-tour="search"]', title: 'Search', body: 'Type a word, such as Doctor, to find matching designs.', placement: 'bottom' },
      { target: '[data-tour="filters"]', title: 'Groups and shapes', body: 'Press a group or a shape to see fewer designs.', placement: 'bottom' },
      { target: '[data-tour="use-design"]', title: 'Use a design', body: 'Press “Studio” to open this design and change the words.', placement: 'top' },
    ],
  },

  interactive: {
    version: 1,
    steps: [
      { title: 'Make a stamp from a form', body: 'Fill in your details and watch your stamp appear.' },
      { target: '[data-tour="ia-style"]', title: 'Style', body: 'Choose how your stamp looks.', placement: 'right' },
      { target: '[data-tour="ia-shape"]', title: 'Shape', body: 'Choose Rectangle, Round or Square.', placement: 'right' },
      { target: '[data-tour="ia-details"]', title: 'Your details', body: 'Type your name, company and address in these boxes.', placement: 'right' },
      { target: '[data-tour="ia-ink"]', title: 'Ink color', body: 'Choose the color of the ink.', placement: 'bottom' },
      { target: '[data-tour="ia-preview"]', title: 'Check your stamp', body: 'Your stamp appears here. Check the spelling.', placement: 'left' },
      { target: '[data-tour="ia-open-studio"]', title: 'Continue', body: 'Press here to open your stamp in the designer and finish it.', placement: 'top' },
    ],
  },

  editor: {
    version: 1,
    steps: [
      { title: 'Make your stamp', body: 'You can make your stamp in a few steps. This guide shows you where everything is.' },
      { target: '[data-tour="tool-ring"]', title: 'Add a border', body: 'Press Circle to add a round border. Square, Oval and Rectangle are next to it.', placement: 'top' },
      { target: '[data-tour="tool-text"]', title: 'Add text', body: 'Press Text to add a straight line of words.', placement: 'top' },
      { target: '[data-tour="tool-top"]', title: 'Curved text', body: 'Press Curved top or Curved bottom to add words that follow the circle.', placement: 'top' },
      { target: '[data-tour="more-tools"]', title: 'More to add', body: 'Press here for more: your logo, symbols, lines, a QR code and the date.', placement: 'top' },
      { target: '[data-tour="settings-panel"]', fallbackTarget: '[data-tour="settings-toggle"]', title: 'Settings', body: 'Here you change the size, the letters and other settings of what you selected.', placement: 'left' },
      { target: '[data-tour="undo"]', title: 'Undo', body: 'Made a mistake? Press Undo to go one step back.', placement: 'bottom' },
      { target: '[data-tour="save"]', title: 'Save', body: 'Press Save to keep your work in your account.', placement: 'bottom' },
      { target: '[data-tour="export"]', title: 'Download', body: 'When your stamp is ready, press here to download it.', placement: 'bottom' },
    ],
  },
};

/** Which guide belongs to a page (exact routes only). */
export const tourKeyForPath = (pathname: string | null): TourPageKey | null => {
  switch (pathname) {
    case '/': return 'home';
    case '/templates': return 'templates';
    case '/interactive': return 'interactive';
    case '/editor': return 'editor';
    default: return null;
  }
};

/** localStorage key: tour_seen:<userId or "guest">:<pageKey>:<version> */
export const tourSeenKey = (userId: string | null | undefined, page: TourPageKey) =>
  `tour_seen:${userId || 'guest'}:${page}:${TOURS[page].version}`;

// Every icon the settings UI uses. Image files live in assets/; small line icons are inline SVG.
import preferenceIcon from '../../assets/preference-icon.svg';
import exitIcon from '../../assets/exit-icon.svg';

export { preferenceIcon, exitIcon };

const svg = (path) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${path}"/></svg>`;
export const ICON = {
  crown: svg('M3 6l4 4 5-7 5 7 4-4-2 13H5L3 6Zm2 10h14'),
  edit: svg('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'),
  trash: svg('M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6'),
  copy: svg('M8 8h12v13H8zM16 8V3H3v13h5'),
  paste: svg('M9 4H5v17h14V4h-4M9 2h6v5H9z'),
  close: svg('M18 6 6 18M6 6l12 12'),
};

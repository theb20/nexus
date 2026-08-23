import { transitionFast, transitionNormal } from './transitions'

// Each export is a ready-to-spread bundle: <motion.div {...fadeVariants} />
// Covers initial/animate/exit so AnimatePresence can drive mount+unmount
// with a single object, matching Chrome's short, functional transitions -
// see motion/constants.ts for the duration/easing tokens behind these.

export const fadeVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: transitionFast
}

export const scaleVariants = {
  initial: { opacity: 0, scale: 0.98 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.98 },
  transition: transitionFast
}

export const slideUpVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8 },
  transition: transitionFast
}

export const slideDownVariants = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: transitionFast
}

// Menus/dropdowns anchored to a trigger element.
export const popoverVariants = {
  initial: { opacity: 0, scale: 0.98, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.98, y: -4 },
  transition: transitionFast
}

// Centered dialogs (submit confirmation, command palette).
export const modalVariants = {
  initial: { opacity: 0, scale: 0.98, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.98, y: 8 },
  transition: transitionNormal
}

export const overlayVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: transitionFast
}

// Tab open/close - width reflow of neighbouring tabs is handled by the
// `layout` prop on the tab element (Framer's FLIP-based layout animation,
// which stays on transform/opacity under the hood) rather than by
// hand-animating width here.
export const tabVariants = {
  initial: { opacity: 0, scale: 0.9 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.9 },
  transition: transitionFast
}

// Toast notifications sliding/fading in from their stack position.
export const toastVariants = {
  initial: { opacity: 0, y: 12, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.12 } },
  transition: transitionNormal
}

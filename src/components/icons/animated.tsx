/**
 * Animated icons: Hugeicons (stroke-rounded, free set) wrapped in motion/react.
 *
 * Every icon takes:
 *   active — play the hover/attention animation (driven by the parent button)
 *   loop   — keep animating while true (used for "working" states)
 * Animations respect the OS "reduce motion" setting via <MotionConfig>.
 */
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Alert02Icon,
  ArrowDown01Icon,
  Cancel01Icon,
  Copy01Icon,
  Download04Icon,
  LeftToRightListBulletIcon,
  LinkSquare02Icon,
  Loading03Icon,
  PlayIcon as HPlay,
  Refresh01Icon,
  Search01Icon,
  SecurityCheckIcon,
  StopIcon as HStop,
  Tick02Icon,
  UnfoldMoreIcon,
  Upload04Icon,
  UserGroupIcon,
  Xls01Icon,
} from '@hugeicons/core-free-icons';
import { motion, type TargetAndTransition, type Transition } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface AnimatedIconProps {
  active?: boolean;
  loop?: boolean;
  size?: number;
  className?: string;
}

export type AnimatedIcon = (p: AnimatedIconProps) => ReactNode;

interface Preset {
  /** Pose while active/looping. Keyframe arrays play once (or repeat when looping). */
  to: TargetAndTransition;
  transition?: Transition;
  /** Initial pose on mount, e.g. a pop-in. */
  from?: TargetAndTransition;
  strokeWidth?: number;
}

const spring: Transition = { type: 'spring', stiffness: 320, damping: 16 };

/** Builds an animated icon from a Hugeicons glyph and a motion preset. */
function make(icon: IconSvgElement, preset: Preset): AnimatedIcon {
  function Icon({ active, loop, size = 16, className }: AnimatedIconProps) {
    const on = active || loop;
    const t: Transition = preset.transition ?? { duration: 0.45, ease: 'easeInOut' };
    return (
      <motion.span
        aria-hidden="true"
        className={cn('inline-flex shrink-0 items-center justify-center', className)}
        style={{ width: size, height: size }}
        initial={preset.from ?? false}
        animate={on ? { opacity: 1, ...preset.to } : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
        transition={on && loop ? { ...t, repeat: Infinity, repeatDelay: 0.25 } : t}
      >
        <HugeiconsIcon icon={icon} size={size} strokeWidth={preset.strokeWidth ?? 1.8} color="currentColor" />
      </motion.span>
    );
  }
  return Icon;
}

/** Check that pops in on mount and when `active` flips on. */
export function CheckIcon({ active, size = 16, className }: AnimatedIconProps) {
  return (
    <motion.span
      key={active ? 'a' : 'r'}
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      initial={{ scale: 0.4, rotate: -25, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={spring}
    >
      <HugeiconsIcon icon={Tick02Icon} size={size} strokeWidth={2.2} color="currentColor" />
    </motion.span>
  );
}

export const CopyIcon = make(Copy01Icon, { to: { scale: [1, 0.85, 1.08, 1], rotate: [0, -8, 0] } });
export const DownloadIcon = make(Download04Icon, { to: { y: [0, 3, 0] } });
export const UploadIcon = make(Upload04Icon, { to: { y: [0, -3, 0] } });
export const SearchIcon = make(Search01Icon, { to: { x: [0, 2, -1, 0], y: [0, -1, 1, 0], rotate: [0, 10, -6, 0] }, transition: { duration: 0.7 } });
export const PlayIcon = make(HPlay, { to: { x: [0, 2, 0], scale: [1, 1.12, 1] } });
export const RefreshIcon = make(Refresh01Icon, { to: { rotate: 360 }, transition: { duration: 0.7, ease: 'easeInOut' } });
export const StopIcon = make(HStop, { to: { scale: [1, 0.78, 1] }, transition: { duration: 0.8 } });
export const ScanListIcon = make(LeftToRightListBulletIcon, { to: { y: [0, -2, 2, 0] }, transition: { duration: 0.9 } });
export const FileSheetIcon = make(Xls01Icon, { to: { rotate: [0, -8, 6, 0], y: [0, -1, 0] } });
export const UsersIcon = make(UserGroupIcon, { to: { scale: [1, 1.15, 1] }, from: { scale: 0.6, opacity: 0 } });
export const ShieldCheckIcon = make(SecurityCheckIcon, { to: { scale: [1, 1.12, 1] } });
export const XIcon = make(Cancel01Icon, { to: { rotate: 90 }, transition: spring });
export const ExternalLinkIcon = make(LinkSquare02Icon, { to: { x: [0, 2, 0], y: [0, -2, 0] } });
export const AlertIcon = make(Alert02Icon, { to: { rotate: [0, -10, 10, -6, 0] }, transition: { duration: 0.6 } });
export const ChevronsUpDownIcon = make(UnfoldMoreIcon, { to: { scale: [1, 1.2, 1] } });
export const ChevronDownIcon = make(ArrowDown01Icon, { to: { rotate: 180 }, transition: spring });

/** Always-spinning loader. */
export function LoaderIcon({ size = 16, className }: AnimatedIconProps) {
  return (
    <motion.span
      aria-hidden="true"
      className={cn('inline-flex shrink-0', className)}
      style={{ width: size, height: size }}
      animate={{ rotate: 360 }}
      transition={{ duration: 0.9, ease: 'linear', repeat: Infinity }}
    >
      <HugeiconsIcon icon={Loading03Icon} size={size} strokeWidth={2} color="currentColor" />
    </motion.span>
  );
}

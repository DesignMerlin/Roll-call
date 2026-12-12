import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import type { AnimatedIcon } from '@/components/icons/animated';

type Props = ComponentProps<typeof Button> & {
  icon?: AnimatedIcon;
  /** Keep the icon animating (e.g. while working). */
  loop?: boolean;
  iconSize?: number;
};

/** shadcn Button whose animated icon plays on hover and keyboard focus. */
export function AnimatedButton({ icon: Icon, loop, iconSize = 16, children, onMouseEnter, onMouseLeave, onFocus, onBlur, ...props }: Props) {
  const [active, setActive] = useState(false);
  return (
    <Button
      {...props}
      onMouseEnter={(e) => (setActive(true), onMouseEnter?.(e))}
      onMouseLeave={(e) => (setActive(false), onMouseLeave?.(e))}
      onFocus={(e) => (setActive(true), onFocus?.(e))}
      onBlur={(e) => (setActive(false), onBlur?.(e))}
    >
      {Icon && <Icon active={active} loop={loop} size={iconSize} />}
      {children}
    </Button>
  );
}

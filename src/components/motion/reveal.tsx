import type { CSSProperties, ElementType, ReactNode } from "react";

type Props = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Pořadí v mřížce, z něj se počítá zpoždění (stagger 60 ms, max 6 kroků). */
  index?: number;
  id?: string;
  "aria-labelledby"?: string;
};

/** Obal, který vyjede zespodu, když se objeví v okně. Řídí ho RevealObserver. */
export function Reveal({ children, as: Tag = "div", className = "", index = 0, ...rest }: Props) {
  const style = { "--reveal-delay": `${Math.min(index, 6) * 60}ms` } as CSSProperties;
  return (
    <Tag className={`reveal ${className}`} style={style} {...rest}>
      {children}
    </Tag>
  );
}

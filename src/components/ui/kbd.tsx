// Keyboard key hint, modelled on shadcn/ui's <Kbd /> (same API), in the same
// style as the icon buttons' hover: no border, light grey fill.

export function Kbd({ className = "", ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={`pointer-events-none inline-flex h-5 min-w-5 w-fit select-none whitespace-nowrap items-center justify-center gap-1 rounded-sm bg-foreground/[0.06] px-1 font-sans text-xs font-medium text-muted ${className}`}
      {...props}
    />
  );
}

export function KbdGroup({ className = "", ...props }: React.ComponentProps<"div">) {
  return <div data-slot="kbd-group" className={`inline-flex items-center gap-1 ${className}`} {...props} />;
}

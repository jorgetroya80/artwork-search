type IconProps = { size?: number };

function StrokeIcon({ size = 18, d }: IconProps & { d: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
    >
      <path d={d} />
    </svg>
  );
}

export const ArrowLeftIcon = (props: IconProps) => (
  <StrokeIcon {...props} d="M20 12H5M11 6l-6 6 6 6" />
);

export const ArrowRightIcon = (props: IconProps) => (
  <StrokeIcon {...props} d="M4 12h15M13 6l6 6-6 6" />
);

export const SearchIcon = (props: IconProps) => (
  <StrokeIcon {...props} d="M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM16 16l4 4" />
);

/** The mark is an arch with a map point: a beauty address in Tashkent. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg aria-hidden viewBox="0 0 20 24" className="h-7 w-auto">
        <path d="M1 23V11C1 6 7 4.5 10 1c3 3.500 9 5 9 10v12Z" className="fill-accent" />
        <circle cx="10" cy="13" r="3" className="fill-ink" />
      </svg>
      <span className="text-xl font-semibold max-[389px]:text-base tracking-[-0.03em]">BeautyMe</span>
    </span>
  );
}

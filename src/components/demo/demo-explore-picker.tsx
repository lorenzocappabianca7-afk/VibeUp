"use client";

/** Title and the filters the guest just chose, shown above the location list. */
export function ExploreResultHeading({
  count,
  chips,
}: {
  count: number;
  chips: string[];
}) {
  return (
    <div>
      <p className="text-xl font-bold tracking-tight text-primary-black">
        {count} location per te
      </p>
      {chips.length > 0 ? (
        <ul className="mt-2 flex min-w-0 flex-wrap gap-2">
          {chips.map((chip) => (
            <li
              key={chip}
              className="max-w-full whitespace-normal break-words rounded-full bg-surface px-3 py-1 text-xs font-semibold leading-snug text-primary-black/70"
            >
              {chip}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

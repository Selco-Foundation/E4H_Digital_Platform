interface ImageTilesProps {
  urls: string[];
  /** Names the pictures: "Panel 1", "Panel 2" and so on. */
  label: string;
}

/** Photos as im's ticket attachments: tiles that open full size in a new tab. */
export function ImageTiles({ urls, label }: ImageTilesProps) {
  return (
    <ul className="flex flex-wrap gap-4">
      {urls.map((url, index) => (
        <li key={url}>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="relative block size-36 shrink-0 overflow-hidden rounded-lg bg-neutral-50 md:size-[156px]"
          >
            <img src={url} alt={`${label} ${index + 1}`} className="size-full object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}

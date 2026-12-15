import { useEffect, useId, useRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ordinal, rating, scenarioNames, SCENARIOS } from "./model";
import type { AreaSelection, Place, Scenario } from "./model";
import { Search } from "./GeoSearch";
export { Search } from "./GeoSearch";
import { scenarioDescriptions } from "./exploration";
import { ModelAppendix } from "./ModelAppendix";

export function Icon({
  name,
  size = 20,
}: {
  name:
    | "arrow"
    | "back"
    | "search"
    | "plus"
    | "minus"
    | "close"
    | "download"
    | "external"
    | "map"
    | "info"
    | "fit";
  size?: number;
}) {
  const paths = {
    arrow: "M4 10h12M11 5l5 5-5 5",
    back: "M16 10H4M9 5l-5 5 5 5",
    search: "M13 13l4 4M8.5 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11",
    plus: "M10 4v12M4 10h12",
    minus: "M4 10h12",
    close: "M5 5l10 10M15 5 5 15",
    download: "M10 3v10M6 9l4 4 4-4M4 14v3h12v-3",
    external: "M11 3h6v6M17 3 8 12M8 4H4v12h12v-4",
    map: "M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2ZM7 3v12M13 5v12",
    info: "M10 9v5M10 6v.1M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16",
    fit: "M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Button({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`button ${className}`} {...props}>
      {children}
    </button>
  );
}
export function SectionHeading({
  number,
  children,
  aside,
}: {
  number?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <h2>
        {number && <span className="section-number">{number}</span>}
        {children}
      </h2>
      {aside}
    </div>
  );
}
export function Metric({
  value,
  label,
  primary = false,
  note,
}: {
  value: string;
  label: string;
  primary?: boolean;
  note?: ReactNode;
}) {
  return (
    <div className={`metric ${primary ? "metric-primary" : ""}`}>
      <div className="metric-value">{value}</div>
      <div className="metric-label">{label}</div>
      {note && <div className="metric-note">{note}</div>}
    </div>
  );
}
export function StateMessage({
  title,
  children,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <div className="state-message" role={busy ? "status" : undefined}>
      <span className="eyebrow">PIONEER ATLAS</span>
      <h1 tabIndex={-1}>{title}</h1>
      <div>{children}</div>
    </div>
  );
}
export function ScenarioSelect({
  value,
  onChange,
}: {
  value: Scenario;
  onChange: (s: Scenario) => void;
}) {
  const id = useId();
  const picker = useRef<HTMLDetailsElement>(null);
  return (
    <div className="scenario-field">
      <span id={id}>Export scenario</span>
      <details ref={picker} className="scenario-picker" onKeyDown={e => {
        if (e.key === "Escape" && picker.current) {
          picker.current.open = false;
          picker.current.querySelector("summary")?.focus();
        }
      }}>
        <summary>{scenarioNames[value]}</summary>
        <div role="radiogroup" aria-labelledby={id}>
          {SCENARIOS.map(s => <label key={s}><input type="radio" name={id} checked={s === value} onChange={() => {
            onChange(s);
            if (picker.current) { picker.current.open = false; picker.current.querySelector("summary")?.focus(); }
          }} />{scenarioNames[s]}</label>)}
        </div>
      </details>
      <span className="scenario-year">by 2030</span>
      <p className="scenario-description">{scenarioDescriptions[value]}</p>
    </div>
  );
}
export function RagBadge({ value, label, nationalExport = false }: { value: string; label?: string; nationalExport?: boolean }) {
  const description = nationalExport ? rating(value).replace("Stronger", "Strong").replace("Weaker", "Weak") : rating(value);
  const colour = value.split("_")[0];
  const tone = ["green", "amber", "red"].includes(colour) ? colour : "grey";
  return (
    <span
      className={`rag-badge rag-${tone}`}
      title={`${label ? `${label}: ` : ""}${description} (${tone})`}
    >
      <i aria-hidden="true" />
      <span>
        {label && `${label}: `}
        {description}
      </span>
    </span>
  );
}
export function EvidenceTrack({
  label,
  value,
  status,
}: {
  label: string;
  value: number;
  status: string;
}) {
  return (
    <div className="evidence-track">
      <div className="track-heading">
        <h3>{label}</h3>
        <RagBadge value={status} />
      </div>
      <div className="track-value">
        {ordinal(value)} <span>percentile</span>
      </div>
      <div className="track" aria-hidden="true">
        <span
          className="track-fill"
          style={{ width: `${Math.max(0, Math.min(value, 100))}%` }}
        />
      </div>
      <div className="track-axis" aria-hidden="true">
        <span>0</span>
        <span>100</span>
      </div>
    </div>
  );
}
export function MethodDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    else if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="method-dialog model-guide"
      aria-labelledby="method-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-heading model-tools">
        <a href="./PIONEER-Atlas-Technical-Appendix.pdf" download>
          <Icon name="download" size={16} /> Download technical appendix (PDF)
        </a>
        <Button onClick={onClose} aria-label="Close model guide">
          <Icon name="close" />
        </Button>
      </div>
      <ModelAppendix />
      <Button className="button-primary" onClick={onClose}>
        Return to the atlas <Icon name="arrow" />
      </Button>
    </dialog>
  );
}

export function PlaceSearchDialog({
  places,
  onClose,
  onSelect,
  onArea,
}: {
  places: Place[];
  onClose: () => void;
  onSelect: (code: string) => void;
  onArea: (area: AreaSelection) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector("input")?.focus();
  }, []);
  return (
    <dialog
      className="method-dialog search-dialog"
      ref={ref}
      onClose={onClose}
      aria-labelledby="search-dialog-title"
    >
      <div className="dialog-heading">
        <h2 id="search-dialog-title">Find a local economy</h2>
        <Button aria-label="Close place search" onClick={onClose}>
          <Icon name="close" />
        </Button>
      </div>
      <Search places={places} onSelect={onSelect} onArea={onArea} />
      <p className="small-note">
        Search by postcode, settlement, constituency, council or local-economy
        name.
      </p>
    </dialog>
  );
}

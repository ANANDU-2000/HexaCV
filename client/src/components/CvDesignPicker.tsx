/**
 * Choose how the CV PDF looks. Downloads use the choice kept on this device;
 * Auto Apply keeps the one for its emails with its rules.
 */
import { useId, useState } from "react";
import { CV_DESIGNS, cvDesign, type CvDesign } from "@shared/cvDesigns";

const KEY = "hexacv.cvDesign";

/** The design used for downloads, remembered on this device. */
export function useCvDesign() {
  const [design, setDesign] = useState(() => cvDesign(localStorage.getItem(KEY)).id);
  const choose = (id: string) => {
    localStorage.setItem(KEY, id);
    setDesign(id);
  };
  return [design, choose] as const;
}

/** A small drawing of the page, so the designs can be told apart at a glance. */
function Sketch({ design }: { design: CvDesign }) {
  const bar = (width: string, color = "#c9ced6", height = 2) => (
    <span className="block shrink-0 rounded-sm" style={{ width, height, backgroundColor: color }} />
  );
  const section = (
    <span className="flex flex-col gap-[3px]">
      <span className="flex items-center gap-1">
        {design.marker === "bar" && <span style={{ width: 2, height: 6, backgroundColor: design.accent }} />}
        {bar("34%", design.accent, 3)}
      </span>
      {design.marker === "rule" && bar("100%", design.accent, 1)}
      {bar("100%")}
      {bar("88%")}
    </span>
  );
  return (
    <span aria-hidden="true" className="flex h-24 flex-col gap-1.5 overflow-hidden rounded-md border border-border bg-white p-2.5">
      <span className={`flex flex-col gap-[3px] ${design.center ? "items-center" : ""}`}>
        {bar(design.nameSize > 25 ? "70%" : "52%", "#1f2328", design.nameSize > 25 ? 7 : 5)}
        {bar("36%", design.accent)}
        {bar("62%")}
      </span>
      {section}
      {section}
    </span>
  );
}

export function CvDesignPicker({
  value,
  onChange,
  label = "CV design",
}: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CV_DESIGNS.map(design => (
          <label
            key={design.id}
            className={`cursor-pointer rounded-lg border p-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
              value === design.id ? "border-primary ring-1 ring-primary" : "border-border"
            }`}
          >
            <input type="radio" name={name} className="sr-only" checked={value === design.id} onChange={() => onChange(design.id)} />
            <Sketch design={design} />
            <span className="mt-2 block text-sm font-medium">{design.name}</span>
            <span className="block text-xs font-normal text-muted-foreground">{design.description}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

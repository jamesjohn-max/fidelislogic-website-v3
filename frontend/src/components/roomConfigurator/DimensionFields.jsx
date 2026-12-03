import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RectangleHorizontal, RectangleVertical } from "lucide-react";
import {
  clamp,
  ROOM_LIMITS,
  getTableLimits,
  getChairLimits,
  getMaxChairsForLayout,
  occupancyLimit,
  DBC_M2_PER_PERSON,
  POD_RADIUS_LIMITS,
  CLASSROOM_DESK_DEPTH,
  CLASSROOM_BLOCK_SEATS,
  maxSeatsPerDesk,
  seatsPerDerivedDesk,
  SEATING_DENSITIES,
  DEFAULT_SEATING_DENSITY,
  seatingSpacingSummary,
} from "../../lib/roomConfiguratorEngine";

const formatNum = (v, decimals) => {
  const n = Number(v.toFixed(decimals));
  return String(n);
};

const STEPPER_BUTTON =
  "flex h-full w-8 shrink-0 items-center justify-center rc-ink-muted transition-[background-color,transform] duration-100 rc-fill-hover rc-fill-active focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100 active:scale-90";

function FieldLabel({ htmlFor, id, children }) {
  return (
    <label htmlFor={htmlFor} id={id} className="text-xs font-medium rc-ink-muted">
      {children}
    </label>
  );
}

// A controlled numeric input that still lets you type freely: the displayed text is
// local state, decoupled from the clamped committed value, so clamping on every
// keystroke can't fight what you're typing. The value is parsed and clamped on blur
// (or Enter), not on every change. With `empty` it shows blank until a value is
// entered — typed, or stepped up from the minimum.
function NumberField({ id, label, value, min, max, step, helper, onChange, decimals = 1, disabled = false, empty = false, error, inputRef, className = "" }) {
  const shown = (v) => (empty ? "" : formatNum(v, decimals));
  const [text, setText] = useState(() => shown(value));
  const focusedRef = useRef(false);
  const innerRef = useRef(null);
  // The handler is kept in a ref and the listener attached once: it has to be a native
  // non-passive listener (React registers `wheel` passively, so preventDefault inside
  // onWheel is ignored), and re-attaching it on every keystroke would be wasteful.
  const onWheelRef = useRef(null);
  // One flick of a trackpad is a stream of small deltas, so steps are taken from an
  // accumulated distance rather than one per event — otherwise a single two-finger
  // scroll runs the value straight to its limit.
  const wheelDistance = useRef(0);

  useEffect(() => {
    if (!focusedRef.current) setText(empty ? "" : formatNum(value, decimals));
  }, [value, decimals, empty]);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;
    const handler = (e) => onWheelRef.current?.(e);
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  const commit = (raw) => {
    const n = parseFloat(raw);
    if (!Number.isFinite(n) && empty) { setText(""); return; }
    const next = Number.isFinite(n) ? clamp(Number(n.toFixed(decimals)), min, max) : value;
    onChange(next);
    setText(formatNum(next, decimals));
  };

  const bump = (delta) => {
    const next = empty ? min : clamp(Number((value + delta).toFixed(decimals)), min, max);
    onChange(next);
    setText(formatNum(next, decimals));
  };

  // The wheel steps the value, but only once the field has been focused — scrolling
  // the page with the pointer happening to pass over a field must never change it,
  // which is the whole reason this control used to refuse the wheel outright.
  // A mouse reports one decisive jump per click of the wheel (and in line units in some
  // browsers); a trackpad reports a stream of small pixel deltas. A click is worth
  // exactly one step — five would make the field unusable with a mouse — while the
  // small deltas are accumulated so a flick stays smooth instead of flying to the limit.
  const WHEEL_NOTCH = 24; // px of trackpad travel per step
  const MOUSE_CLICK_DELTA = 50; // a jump this big is a wheel click, not a flick
  onWheelRef.current = (e) => {
    if (disabled || !focusedRef.current) return;
    e.preventDefault();
    // Scrolling up is a negative delta and should raise the value.
    if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= MOUSE_CLICK_DELTA) {
      wheelDistance.current = 0;
      bump(-Math.sign(e.deltaY) * step);
      return;
    }
    wheelDistance.current += e.deltaY;
    const notches = Math.trunc(wheelDistance.current / WHEEL_NOTCH);
    if (!notches) return;
    wheelDistance.current -= notches * WHEEL_NOTCH;
    bump(-notches * step);
  };

  return (
    <div className={`flex min-w-0 flex-col gap-1 ${disabled ? "opacity-40" : ""} ${className}`}>
      {label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <div
        className={`flex h-10 items-center overflow-hidden rounded-lg border rc-fill shadow-sm transition-[border-color,box-shadow] focus-within:ring-2 ${
          error ? "border-red-400/50 focus-within:border-red-400/60 focus-within:ring-red-500/20" : "rc-border focus-within:border-blue-400/60 focus-within:ring-blue-500/20"
        }`}
      >
        <button type="button" aria-label={`Decrease ${label || id}`} disabled={disabled || empty || value <= min} onClick={() => bump(-step)} className={STEPPER_BUTTON}>
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          ref={(el) => {
            innerRef.current = el;
            if (typeof inputRef === "function") inputRef(el);
            else if (inputRef) inputRef.current = el;
          }}
          id={id}
          type="text"
          inputMode="decimal"
          value={text}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onFocus={(e) => {
            focusedRef.current = true;
            e.currentTarget.select();
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => {
            focusedRef.current = false;
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") { setText(shown(value)); e.currentTarget.blur(); }
            // The keyboard's half of the wheel: a stepper that can only be driven by
            // scrolling would put the quickest way to change a value out of reach of
            // anyone not using a mouse.
            if (e.key === "ArrowUp") { e.preventDefault(); bump(step); }
            if (e.key === "ArrowDown") { e.preventDefault(); bump(-step); }
          }}
          className="h-full w-full min-w-0 border-x rc-border bg-transparent text-center text-[15px] font-semibold tabular-nums rc-ink outline-none disabled:cursor-not-allowed"
        />
        <button type="button" aria-label={`Increase ${label || id}`} disabled={disabled || (!empty && value >= max)} onClick={() => bump(step)} className={STEPPER_BUTTON}>
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      {error && (
        <span id={`${id}-error`} className="text-xs font-medium rc-danger">
          {error}
        </span>
      )}
      {helper && <span className="text-xs rc-ink-muted">{helper}</span>}
    </div>
  );
}

// iOS-style segmented control: a white thumb slides along a grey track to the chosen
// option. Options share the width equally, so the thumb's position is just its index.
export function Segmented({ label, options, value, onChange, helper, disabledIds = [] }) {
  const index = Math.max(0, options.findIndex((o) => o.id === value));
  const labelId = `rc-seg-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span id={labelId} className="text-xs font-medium rc-ink-muted">{label}</span>
      <div role="radiogroup" aria-labelledby={labelId} className="relative flex h-10 rounded-lg rc-fill p-1">
        <span
          aria-hidden="true"
          className="absolute bottom-1 left-1 top-1 rounded-md bg-[color:var(--rc-panel)] shadow-[0_1px_3px_rgba(15,23,42,0.12),0_0_0_0.5px_rgba(15,23,42,0.06)] transition-transform duration-300 ease-out-strong motion-reduce:transition-none"
          style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
        />
        {options.map((o) => {
          const active = o.id === value;
          const Icon = o.icon;
          const disabled = disabledIds.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={o.iconOnly ? o.label : undefined}
              title={o.iconOnly ? o.label : undefined}
              disabled={disabled}
              onClick={() => onChange(o.id)}
              className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-40 ${
                active ? "rc-ink" : "rc-ink-muted rc-ink-hover"
              }`}
            >
              {Icon && <Icon className="h-4 w-4" />}
              {!o.iconOnly && o.label}
            </button>
          );
        })}
      </div>
      {helper && <span className="text-xs rc-ink-muted">{helper}</span>}
    </div>
  );
}

const ROOM_FIELDS = [
  { key: "length", label: "Length (m)" },
  { key: "width", label: "Width (m)" },
  { key: "height", label: "Height (m)" },
];

// The room's measurements, blank until entered (`entered` says which have been). Each
// time the page reports an attempt to move on with one missing (`attempt`), the
// missing ones say so and the first takes focus.
export function RoomSizeFields({ room, entered, onRoomChange, attempt = 0 }) {
  const refs = useRef({});
  const latest = useRef(entered);
  latest.current = entered;

  useEffect(() => {
    if (!attempt) return;
    const missing = ROOM_FIELDS.find((f) => !latest.current[f.key]);
    if (missing) refs.current[missing.key]?.focus();
  }, [attempt]);

  return (
    <div className="grid grid-cols-3 gap-2">
      {ROOM_FIELDS.map(({ key, label }) => (
        <NumberField
          key={key}
          id={`rc-room-${key}`}
          label={label}
          value={room[key]}
          empty={!entered[key]}
          error={attempt > 0 && !entered[key] ? "Required" : null}
          inputRef={(el) => { refs.current[key] = el; }}
          min={ROOM_LIMITS[key][0]}
          max={ROOM_LIMITS[key][1]}
          step={0.1}
          onChange={(v) => onRoomChange({ ...room, [key]: v }, key)}
        />
      ))}
    </div>
  );
}

const ORIENTATIONS = [
  { id: 0, label: "Landscape", icon: RectangleHorizontal, iconOnly: true },
  { id: 90, label: "Portrait", icon: RectangleVertical, iconOnly: true },
];

// Table size and orientation. Only the dimensions that apply to the chosen layout are
// shown; in Open Collaboration, selecting a pod on the plan swaps these for that one
// pod's diameter so it can be resized on its own.
export function TableFields({
  room,
  table,
  layout,
  onTableChange,
  onOrientationChange,
  layoutSupportsTable,
  lengthApplicable,
  widthApplicable,
  deskDepthApplicable,
  selectedPodDiameter,
  selectedPodRadiusLimits = POD_RADIUS_LIMITS,
  onResizeSelectedPod,
}) {
  const tableLimits = getTableLimits(room, layout);
  const podSelected = selectedPodDiameter != null;
  if (podSelected) {
    return (
      <NumberField
        id="rc-pod-diameter"
        label="Selected pod diameter (m)"
        value={selectedPodDiameter}
        min={selectedPodRadiusLimits[0] * 2}
        max={selectedPodRadiusLimits[1] * 2}
        step={0.1}
        helper={`Max ${(selectedPodRadiusLimits[1] * 2).toFixed(1)} m in this room`}
        onChange={onResizeSelectedPod}
      />
    );
  }
  // U-shape: length runs along the legs, width is the span across the U. A front-row
  // table's width is how deep it is, front to back.
  const ushape = layout === "ushape";
  const frontRow = layout === "frontrow";
  // Rotating swaps which raw table dimension sits on which room axis. If the
  // swapped footprint is bigger than the room itself along that axis, the table
  // would stick out through the walls, so block the rotation instead.
  const orientationWouldOverflow = table.width > room.length || table.length > room.width;
  const otherOrientation = table.orientation === 0 ? 90 : 0;
  if (deskDepthApplicable) {
    return (
      <NumberField
        id="rc-desk-depth"
        label="Desk depth (m)"
        value={table.deskDepth ?? CLASSROOM_DESK_DEPTH.default}
        min={CLASSROOM_DESK_DEPTH.min}
        max={CLASSROOM_DESK_DEPTH.max}
        step={0.05}
        decimals={2}
        helper={`Front to back · ${CLASSROOM_DESK_DEPTH.min}–${CLASSROOM_DESK_DEPTH.max} m`}
        className="max-w-[180px]"
        onChange={(v) => onTableChange({ ...table, deskDepth: v })}
      />
    );
  }
  if (!lengthApplicable && !widthApplicable && !layoutSupportsTable) return null;
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {lengthApplicable && (
          <NumberField
            id="rc-table-length"
            label={ushape ? "Legs (m)" : "Length (m)"}
            value={table.length}
            min={tableLimits.length[0]}
            max={tableLimits.length[1]}
            step={0.1}
            helper={`Max ${tableLimits.length[1].toFixed(1)}`}
            onChange={(v) => onTableChange({ ...table, length: v })}
          />
        )}
        {widthApplicable && (
          <NumberField
            id="rc-table-width"
            label={ushape ? "Across (m)" : frontRow ? "Depth (m)" : "Width (m)"}
            value={table.width}
            min={tableLimits.width[0]}
            max={tableLimits.width[1]}
            step={0.1}
            helper={`Max ${tableLimits.width[1].toFixed(1)}`}
            onChange={(v) => onTableChange({ ...table, width: v })}
          />
        )}
        {layoutSupportsTable && (
          <Segmented
            label="Orientation"
            options={ORIENTATIONS}
            value={table.orientation}
            onChange={onOrientationChange}
            disabledIds={orientationWouldOverflow ? [otherOrientation] : []}
            helper={orientationWouldOverflow ? "Too long to turn" : table.orientation === 0 ? "Landscape" : "Portrait"}
          />
        )}
      </div>
      {/* Boardroom tables: nobody sits with their back to the screen and camera. */}
      {layout === "rectangular" && (
        <label className="flex min-h-[32px] cursor-pointer items-center gap-2 text-xs font-medium rc-ink-soft">
          <input
            type="checkbox"
            checked={!!table.screenEndFree}
            onChange={(e) => onTableChange({ ...table, screenEndFree: e.target.checked })}
            className="h-4 w-4 cursor-pointer accent-blue-500"
          />
          No seats at the screen end
        </label>
      )}
    </>
  );
}

export function SeatingFields({
  room,
  table,
  layout,
  chairCount,
  onChairCountChange,
  seatingDensity = DEFAULT_SEATING_DENSITY,
  onSeatingDensityChange,
  // Classroom only. `seatsPerDesk` is the default desk size (null = the standard six),
  // `desksSet` is true once the desk list is real — from then on the desks, not this
  // headcount, set the plan's seats, so it reads `seatTotal` instead of being editable.
  // `canAddDesk` answers whether one more desk still fits; the page decides that, since
  // the reason it doesn't is the same occupancy limit the Chairs hint already explains.
  seatsPerDesk = null,
  onSeatsPerDeskChange,
  onAddDesk,
  canAddDesk = true,
  deskCount = 0,
  desksSet = false,
  seatTotal,
}) {
  const classroom = layout === "classroom";
  // seatsPerDesk changes how many seats the classroom fits (a desk is never split across
  // rows), so both figures are read at the desk size actually in force.
  const chairLimits = getChairLimits(layout, room, table, seatingDensity, seatsPerDesk);
  // When the room's occupancy, not the furniture, sets the most seats, say so.
  const occupancy = occupancyLimit(room);
  const cappedByCode = chairLimits[1] === occupancy && getMaxChairsForLayout(layout, room, table, seatingDensity, seatsPerDesk) > occupancy;
  const codeReason = `Dubai Building Code allows 1 person per ${DBC_M2_PER_PERSON} m² (${(room.length * room.width).toFixed(1)} m² room)`;
  // The most one desk can seat here: a single row's worth across the room, which in a
  // narrow room is fewer than the standard six — the stepper has to reach it, so it is
  // the stepper's maximum and the value shown is the one the plan draws.
  const deskSeatCap = classroom ? Math.max(1, maxSeatsPerDesk(room, seatingDensity)) : CLASSROOM_BLOCK_SEATS;
  const perDesk = classroom ? seatsPerDerivedDesk(room, seatingDensity, seatsPerDesk) : CLASSROOM_BLOCK_SEATS;
  // A dead Add desk needs its reason on it: the limit is the room's permitted occupancy
  // or what the floor fits, neither of which is a fault to be fixed by pressing harder.
  const addDeskBlocked = canAddDesk
    ? null
    : cappedByCode
    ? `Room is full at ${occupancy} people: ${codeReason}`
    : `Room is full: only ${chairLimits[1]} seats fit this layout`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <label htmlFor="rc-chairs" className="block text-sm font-semibold rc-ink">Chairs</label>
          <span className="block text-xs rc-ink-muted">
            {desksSet
              ? "Set by the desks now: change a desk's seats on the plan, or add a desk below"
              : cappedByCode
              ? `Up to ${occupancy}: ${codeReason}`
              : `Up to ${chairLimits[1]} fit this layout`}
          </span>
        </div>
        {desksSet ? (
          // Not a field: the headcount no longer drives the layout, so it is shown as
          // what the desks come to rather than sitting there looking editable.
          <output
            id="rc-chairs"
            aria-live="polite"
            className="flex h-10 w-[120px] shrink-0 items-center justify-center rounded-lg border rc-border rc-fill text-[15px] font-semibold tabular-nums rc-ink"
          >
            {seatTotal}
          </output>
        ) : (
          <NumberField
            id="rc-chairs"
            value={chairCount}
            min={chairLimits[0]}
            max={chairLimits[1]}
            step={1}
            decimals={0}
            className="w-[120px] shrink-0"
            onChange={(v) => onChairCountChange(Math.round(v))}
          />
        )}
      </div>
      {/* The classroom's desks: how many seats a desk gets by default (desks sized by
          hand on the plan keep their own), and one more desk. */}
      {classroom && onSeatsPerDeskChange && (
        <div className="flex flex-wrap items-start gap-3">
          <NumberField
            id="rc-seats-per-desk"
            label="Seats per desk"
            value={perDesk}
            min={1}
            max={deskSeatCap}
            step={1}
            decimals={0}
            helper={seatsPerDesk == null && perDesk === CLASSROOM_BLOCK_SEATS ? `${CLASSROOM_BLOCK_SEATS} (standard)` : `Up to ${deskSeatCap} in this room`}
            className="w-[150px] shrink-0"
            onChange={(v) => onSeatsPerDeskChange(Math.round(v))}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <FieldLabel id="rc-add-desk-label">Desks</FieldLabel>
            <button
              type="button"
              onClick={onAddDesk}
              disabled={!canAddDesk}
              title={addDeskBlocked || undefined}
              aria-describedby="rc-add-desk-label"
              className="flex h-10 items-center gap-1.5 rounded-lg border rc-border rc-fill px-3 text-[13px] font-semibold rc-ink shadow-sm transition-transform duration-100 rc-fill-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:active:scale-100"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              Add desk
            </button>
            <span className="text-xs rc-ink-muted">
              {addDeskBlocked ? (cappedByCode ? `At the ${occupancy}-person limit` : "No room for another desk") : `${deskCount} on the plan`}
            </span>
          </div>
        </div>
      )}
      {/* How tightly seats are packed — changes how many chairs fit (the Chairs max). */}
      <Segmented
        label="Seating spacing"
        options={SEATING_DENSITIES}
        value={seatingDensity}
        onChange={onSeatingDensityChange}
        helper={seatingSpacingSummary(layout, seatingDensity)}
      />
    </div>
  );
}

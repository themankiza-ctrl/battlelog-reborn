import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { BF4_MAPS, BF4_MODES } from "../../api/lib/bf4meta";
import { useDeviceSetting } from "../hooks/use-device-setting";
import { assignmentPacks, assignments, normalizeAssignmentProgress } from "../lib/bf4-assignments";
import { Panel } from "./bits";
import { ProgressBar } from "./progress-bar";

export function AssignmentPlanner({ personaId, rank }: { personaId: string; rank: number | null }) {
  const [progress, save] = useDeviceSetting(`bl.bf4.assignments.${personaId}`, "reborn:bf4-assignments", normalizeAssignmentProgress);
  const [pack, setPack] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const options = assignments.filter(assignment => !pack || assignment.pack === pack);
  const assignment = options.find(item => item.id === assignmentId) ?? options[0];
  const values = progress[assignment.id] ?? {};
  const completed = assignment.objectives.filter(objective => values[objective.id] === objective.target).length;
  const totalCompleted = assignments.filter(item => item.objectives.every(objective => progress[item.id]?.[objective.id] === objective.target)).length;

  function updateObjective(id: string, value: number) {
    const next = normalizeAssignmentProgress({ ...progress, [assignment.id]: { ...values, [id]: value } });
    setSaveFailed(!save(next));
  }

  return <section id="assignments" className="scroll-mt-28" aria-label="Assignment planner">
    <Panel title="Assignment planner" right={`${totalCompleted} / ${assignments.length} checked off`} bodyClass="p-4 space-y-4">
      <p className="text-xs text-dim">Track BF4 multiplayer weapon assignments on this browser. Enter the counts you see in-game and check off single-round objectives once completed.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs text-dim">Expansion
          <select className="bl-input w-full" value={pack} onChange={event => setPack(event.target.value)}>
            <option value="">All expansions</option>
            {Object.keys(assignmentPacks).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-dim">Assignment
          <select className="bl-input w-full" value={assignment.id} onChange={event => setAssignmentId(event.target.value)}>
            {options.map(item => <option key={item.id} value={item.id}>{item.reward} · {item.name}</option>)}
          </select>
        </label>
      </div>
      <div className="space-y-3 border border-line bg-panel2 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h3 className="font-display font-semibold text-ink">{assignment.name}</h3>
            <p className="text-xs text-dim">Unlocks {assignment.reward} · {assignment.pack} · Rank 10{rank != null && rank < 10 && ` (currently ${rank})`}</p>
            {assignment.requires && <p className="mt-1 text-xs text-dim">Prerequisite: {assignment.requires}</p>}
          </div>
          <span className="text-xs tabnum text-accent">{completed} / {assignment.objectives.length} objectives</span>
        </div>
        <ProgressBar label={`${assignment.name} objectives completed`} current={completed} target={assignment.objectives.length} />
        <ul className="divide-y divide-line">
          {assignment.objectives.map(objective => {
            const current = values[objective.id] ?? 0;
            return <li key={objective.id} className="space-y-2 py-2.5">
              {objective.target === 1 ? <label className="flex min-h-8 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 shrink-0 accent-[var(--bl-accent)]" checked={current === 1}
                  onChange={event => updateObjective(objective.id, Number(event.target.checked))} />
                <span>{objective.label}</span>
              </label> : <div className="flex items-center justify-between gap-3">
                <span className="text-sm">{objective.label}</span>
                <label className="flex shrink-0 items-center gap-2 text-xs tabnum text-dim">
                  <input className="bl-input w-16" type="number" min={0} max={objective.target} step={1} placeholder="0"
                    aria-label={objective.label} value={current || ""} onChange={event => updateObjective(objective.id, Number(event.target.value))} />
                  <span>/ {objective.target}</span>
                </label>
              </div>}
              <ProgressBar label={objective.label} current={current} target={objective.target} />
            </li>;
          })}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {assignment.maps?.map(map => <Link key={map} to={`/bf4/servers?${new URLSearchParams({ map })}`} className="btn text-xs">{BF4_MAPS[map]} servers</Link>)}
        {assignment.mode && <Link to={`/bf4/servers?${new URLSearchParams({ mode: assignment.mode })}`} className="btn text-xs">{BF4_MODES[assignment.mode].name} servers</Link>}
        {!assignment.maps?.length && !assignment.mode && <Link to="/bf4/servers" className="btn text-xs">Browse BF4 servers</Link>}
        <a href={assignmentPacks[assignment.pack]} target="_blank" rel="noopener noreferrer" className="btn text-xs">Assignment reference <ExternalLink className="size-3" /></a>
      </div>
      {saveFailed && <p role="status" className="text-xs text-dim">Browser storage is unavailable. Changes will last for this session.</p>}
    </Panel>
  </section>;
}

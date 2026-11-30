import { remainingDays } from "../lib/challenges.js";

export default function ChallengeCard({ challenge, onView, onEdit, onEnd }) {
  const daysLeft = remainingDays(challenge);
  const percent = Math.max(0, Math.min(100, Math.round((challenge.progress || 0) * 100)));
  return (
    <div className="card flex flex-col gap-2">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h3 className="min-w-0 break-words font-semibold">{challenge.title}</h3>
        {challenge.status === "active" && (
          <span className="text-xs text-muted">{daysLeft} hari lagi</span>
        )}
      </div>
      <div className="w-full bg-surface-2 rounded h-2">
        <div className="bg-success h-2 rounded" style={{ width: `${percent}%` }} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onView(challenge)} className="btn btn-secondary min-h-10">
          Detail
        </button>
        {challenge.status === "active" && (
          <>
            <button type="button" onClick={() => onEdit(challenge)} className="btn btn-secondary min-h-10">
              Edit
            </button>
            <button type="button" onClick={() => onEnd(challenge)} className="btn btn-secondary min-h-10">
              Akhiri
            </button>
          </>
        )}
      </div>
    </div>
  );
}

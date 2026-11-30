import { useState } from "react";
import Page from "../layout/Page";
import PageHeader from "../layout/PageHeader";
import ChallengeList from "../components/ChallengeList.jsx";
import ChallengeCreatorModal from "../components/ChallengeCreatorModal.jsx";
import ChallengeDetail from "../components/ChallengeDetail.jsx";

export default function ChallengesPage({ challenges = [], onAdd, onUpdate, txs }) {
  const [tab, setTab] = useState("active");
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);

  const actives = challenges.filter((c) => c.status === "active");
  const completed = challenges.filter((c) => c.status !== "active");

  const openCreate = () => { setEditing(null); setCreatorOpen(true); };
  const openEdit = (challenge) => { setEditing(challenge); setCreatorOpen(true); };
  const save = (challenge) => {
    if (editing) onUpdate(editing.id, challenge);
    else onAdd(challenge);
  };

  return (
    <Page>
      <PageHeader title="Tantangan" description="Bangun kebiasaan keuangan yang lebih baik.">
        <button type="button" className="btn btn-primary" onClick={openCreate}>Buat Tantangan</button>
      </PageHeader>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status tantangan">
          {[
            { value: "active", label: "Aktif", count: actives.length },
            { value: "completed", label: "Selesai / berakhir", count: completed.length },
          ].map((item) => (
            <button key={item.value} type="button" aria-pressed={tab === item.value}
              className={`btn ${tab === item.value ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setTab(item.value)}>
              {item.label} ({item.count})
            </button>
          ))}
        </div>
        <ChallengeList
          challenges={tab === "active" ? actives : completed}
          onView={setDetail}
          onEdit={openEdit}
          onEnd={(challenge) => {
            if (window.confirm(`Akhiri tantangan "${challenge.title}"?`)) {
              onUpdate(challenge.id, { status: "failed", completed: false });
            }
          }}
        />
        <ChallengeCreatorModal open={creatorOpen} initial={editing} onClose={() => setCreatorOpen(false)} onSave={save} />
        <ChallengeDetail challenge={detail} txs={txs} onClose={() => setDetail(null)} />
      </div>
    </Page>
  );
}
